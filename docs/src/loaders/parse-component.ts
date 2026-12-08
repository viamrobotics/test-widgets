import ts from 'typescript'

/** One prop of a component's props contract, as the docs props table lists it. */
interface ComponentProp {
	name: string
	type: string
	optional: boolean
	/** Declared with `$bindable()`, so `bind:` works on it. */
	bindable: boolean
	description: string
	default?: string
}

/** The props type a component imports instead of declaring, and the specifier it imports it from. */
interface PropsImport {
	/** The exported interface name in the imported module. */
	type: string
	/** The module specifier verbatim, such as `./board-name-entry-props` or `#lib/resource-widget-types.js`. */
	specifier: string
}

/** A props interface's members and its `extends` clause. */
export interface PropsContract {
	/** The `extends` clause of the props interface, verbatim. */
	extends?: string
	props: ComponentProp[]
}

/** What a Svelte component's source says about itself, before any imported props type is read. */
interface ParsedComponent extends PropsContract {
	/** The `@component` block, markdown, with the `@component` marker stripped. */
	doc: string
	/** The type annotation on `$props()`, such as `Props` or `BoardNameEntryProps`. */
	propsType?: string
	/**
	 * The type the annotation names when no local interface matches it, with its import
	 * specifier when an `import type` names it. Its members are read from that module.
	 */
	unresolved?: { type: string; specifier?: string }
}

const DOC_BLOCK = /<!--\s*@component\s*([\s\S]*?)-->/
const SCRIPT_BLOCK = /<script[^>]*>([\s\S]*?)<\/script>/g
// The type never spans a line or holds a `}`, which keeps the match off the `pin: alias` colons
// inside the destructuring pattern.
const PROPS_ANNOTATION = /:\s*([^=;\n}]+?)\s*=\s*\$props\(\)/
const BINDABLE = /(\w+)\s*=\s*\$bindable\(/g
const DESTRUCTURE_BLOCK = /(?:const|let)\s*\{([\s\S]*?)\}\s*:\s*[^=]+=\s*\$props\(\)/

const jsDocText = (comment: ts.JSDoc['comment']) => (ts.getTextOfJSDocComment(comment) ?? '').trim()

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const destructureDefault = (script: string, name: string): string | undefined => {
	const block = DESTRUCTURE_BLOCK.exec(script)?.[1] ?? ''
	const match = new RegExp(`(?:^|[,{\\s])${escapeRegExp(name)}\\s*=\\s*([^,\\n]+)`).exec(block)
	if (!match) return undefined
	const raw = match[1].trim()
	const bindable = /^\$bindable\((.*)\)$/.exec(raw)
	if (bindable) return bindable[1].trim() || undefined
	return raw
}

const parseSource = (text: string) =>
	ts.createSourceFile('component.ts', text, ts.ScriptTarget.Latest, true)

const unquotedName = (member: ts.PropertySignature, file: ts.SourceFile) =>
	member.name.getText(file).replace(/^['"]|['"]$/g, '')

/** The name a type node refers to, without type arguments: `WithQueryClientProps<TProps>` reads as `WithQueryClientProps`. */
const referencedName = (type: ts.TypeNode, file: ts.SourceFile) =>
	ts.isTypeReferenceNode(type) ? type.typeName.getText(file) : type.getText(file)

/** The type names an annotation joins with `&`, or the annotation's own name when it is no intersection. */
const annotationNames = (propsType: string | undefined): string[] => {
	if (propsType === undefined) return []
	// A type only parses as a statement, so wrap it in an alias to read its AST.
	const annotation = parseSource(`type Annotation = ${propsType};`)
	const declaration = annotation.statements[0]
	if (!ts.isTypeAliasDeclaration(declaration)) return [propsType]
	if (!ts.isIntersectionTypeNode(declaration.type))
		return [referencedName(declaration.type, annotation)]
	return declaration.type.types.map((type) => referencedName(type, annotation))
}

const findInterface = (file: ts.SourceFile, names: string[]) =>
	file.statements
		.filter(ts.isInterfaceDeclaration)
		.find((declaration) => names.includes(declaration.name.text))

/** The type an `import type { X }`, or `import { type X }`, binds to `local`, with its specifier. */
const findTypeImport = (file: ts.SourceFile, local: string): PropsImport | undefined => {
	for (const statement of file.statements) {
		if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier))
			continue
		const bindings = statement.importClause?.namedBindings
		if (!bindings || !ts.isNamedImports(bindings)) continue
		const element = bindings.elements.find((candidate) => candidate.name.text === local)
		if (element)
			return {
				type: element.propertyName?.text ?? element.name.text,
				specifier: statement.moduleSpecifier.text,
			}
	}
	return undefined
}

const readProp = (
	member: ts.PropertySignature,
	file: ts.SourceFile,
	script: string,
	bindable: Set<string>
): ComponentProp => {
	const name = unquotedName(member, file)
	const description = ts
		.getJSDocCommentsAndTags(member)
		.filter(ts.isJSDoc)
		.map((doc) => jsDocText(doc.comment))
		.join(' ')
		.trim()
	const defaultTag = ts.getJSDocTags(member).find((tag) => tag.tagName.text === 'default')
	return {
		name,
		type: member.type?.getText(file) ?? 'unknown',
		optional: member.questionToken !== undefined,
		bindable: bindable.has(name),
		description,
		default: defaultTag ? jsDocText(defaultTag.comment) : destructureDefault(script, name),
	}
}

const readContract = (
	node: ts.InterfaceDeclaration | undefined,
	file: ts.SourceFile,
	script: string
): PropsContract => {
	const bindable = new Set([...script.matchAll(BINDABLE)].map((match) => match[1]))
	return {
		extends: node?.heritageClauses
			?.flatMap((clause) => clause.types.map((type) => type.getText(file)))
			.join(', '),
		props:
			node?.members
				.filter(ts.isPropertySignature)
				.map((member) => readProp(member, file, script, bindable)) ?? [],
	}
}

/** The script block that calls `$props()`, past any module script. */
const propsScript = (source: string) =>
	[...source.matchAll(SCRIPT_BLOCK)]
		.map((match) => match[1])
		.find((candidate) => candidate.includes('$props()')) ?? ''

/** Pull the `@component` doc block and the props contract out of a Svelte component's source. */
export const parseComponentSource = (source: string): ParsedComponent => {
	const doc = DOC_BLOCK.exec(source)?.[1]?.trim() ?? ''
	const script = propsScript(source)
	const propsType = PROPS_ANNOTATION.exec(script)?.[1]?.trim()
	const file = parseSource(script)
	const names = annotationNames(propsType)
	const node = findInterface(file, names)
	const parsed: ParsedComponent = { doc, propsType, ...readContract(node, file, script) }
	if (propsType === undefined || node !== undefined) return parsed

	for (const name of names) {
		const imported = findTypeImport(file, name)
		if (imported) return { ...parsed, unresolved: imported }
	}
	return { ...parsed, unresolved: { type: names[0] ?? propsType } }
}

/**
 * Read the props contract a component imports: `interface <type>` in `moduleSource`, with
 * bindables and destructuring defaults from the component's own `$props()` call. Returns
 * `undefined` when the module declares no such interface.
 */
export const parseImportedProps = (
	componentSource: string,
	moduleSource: string,
	type: string
): PropsContract | undefined => {
	const module = parseSource(moduleSource)
	const node = findInterface(module, [type])
	if (!node) return undefined
	return readContract(node, module, propsScript(componentSource))
}
