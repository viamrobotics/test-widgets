import type { Loader } from 'astro/loaders'

import { readFile } from 'node:fs/promises'
import { dirname, join, posix } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

import type { PropsContract } from './parse-component'
import type { WidgetData, WidgetSize } from './widget-schema'

import { parseComponentSource, parseImportedProps } from './parse-component'
import { widgetSchema } from './widget-schema'

/** A resource namespace export of `src/lib/index.ts`, such as `Motor`. */
interface WidgetNamespace {
	name: string
	/** The namespace's `index.ts`, relative to `lib`. */
	index: string
}

/** One member a namespace's `index.ts` exports, such as `GoFor`. */
interface WidgetMember {
	name: string
	/** The component file, relative to `lib`. */
	file: string
}

/** What `resourceWidgets` says about one widget component. */
interface CatalogEntry {
	/** The widget's key in its resource's `widgets`, such as `goFor`. */
	key: string
	kind?: 'api' | 'control'
	size?: WidgetSize
}

/** One `widgets` collection entry before Astro validates and renders it. */
interface WidgetEntry {
	id: string
	/** The `@component` block, markdown. */
	doc: string
	data: WidgetData
}

interface WidgetNamespacesOptions {
	/** Loader name, shown in the content-layer log. */
	name: string
	/** The package's `src/lib/` directory. */
	lib: URL
	/** Namespace names to load. Every namespace loads when it is absent. */
	include?: string[]
}

const NAMESPACE_EXPORT = /export \* as (\w+) from '\.\/([\w/-]+\/index\.ts)'/g
const MEMBER_EXPORT = /export \{ default as (\w+) \} from '\.\/([\w/-]+\.svelte)'/g
const LIB_ALIAS = '#lib/'
const SVELTE_DEFAULT_IMPORT = /^import (\w+) from '\.\/([\w/-]+\.svelte)'$/gm

/** The `namespace` of the `commonWidgets` entries, which no namespace export holds. */
export const COMMON_NAMESPACE = 'commonWidgets'

/** Kebab-case of an export name, keeping an acronym together: `MLModel` reads as `ml-model`. */
const kebab = (name: string) =>
	name
		.replace(/([A-Z])([A-Z][a-z])/g, '$1-$2')
		.replace(/([a-z0-9])([A-Z])/g, '$1-$2')
		.toLowerCase()

/** Every `export * as <Namespace>` of `lib/index.ts`, in export order. */
const readNamespaces = async (lib: string): Promise<WidgetNamespace[]> => {
	const source = await readFile(join(lib, 'index.ts'), 'utf8')
	return [...source.matchAll(NAMESPACE_EXPORT)].map((match) => ({
		name: match[1],
		index: match[2],
	}))
}

/** Every `export { default as <Member> }` of a namespace's `index.ts`, in export order. */
const readMembers = async (lib: string, namespace: WidgetNamespace): Promise<WidgetMember[]> => {
	const source = await readFile(join(lib, namespace.index), 'utf8')
	const folder = posix.dirname(namespace.index)
	return [...source.matchAll(MEMBER_EXPORT)].map((match) => ({
		name: match[1],
		file: posix.join(folder, match[2]),
	}))
}

const findProperty = (object: ts.ObjectLiteralExpression, name: string) =>
	object.properties
		.filter(ts.isPropertyAssignment)
		.find((property) => ts.isIdentifier(property.name) && property.name.text === name)?.initializer

const readString = (object: ts.ObjectLiteralExpression, name: string) => {
	const value = findProperty(object, name)
	return value && ts.isStringLiteral(value) ? value.text : undefined
}

const readObject = (object: ts.ObjectLiteralExpression, name: string) => {
	const value = findProperty(object, name)
	return value && ts.isObjectLiteralExpression(value) ? value : undefined
}

const isKind = (value: string | undefined): value is 'api' | 'control' =>
	value === 'api' || value === 'control'

const readSize = (definition: ts.ObjectLiteralExpression): WidgetSize | undefined => {
	const size = readObject(definition, 'size')
	const width = size && readObject(size, 'width')
	if (!size || !width) return undefined
	const min = readString(width, 'min')
	const max = readString(width, 'max')
	const height = readString(size, 'height')
	if (min === undefined || max === undefined || height === undefined) return undefined
	return { width: { min, max }, height }
}

/** The `<Namespace>.<Member>` a widget definition's `component` names, with its key and definition. */
const readDefinition = (node: ts.Node) => {
	if (!ts.isPropertyAssignment(node) || !ts.isIdentifier(node.name)) return undefined
	const definition = node.initializer
	if (!ts.isObjectLiteralExpression(definition)) return undefined
	const component = findProperty(definition, 'component')
	if (!component || !ts.isPropertyAccessExpression(component)) return undefined
	return { component: component.getText(), key: node.name.text, definition }
}

/**
 * Every widget definition in `lib/resource-widgets.ts`, keyed by the component it names,
 * such as `Motor.QuickMove`. A component two resources list keeps its first entry.
 */
const readCatalog = async (lib: string): Promise<Map<string, CatalogEntry>> => {
	const source = await readFile(join(lib, 'resource-widgets.ts'), 'utf8')
	const file = ts.createSourceFile('resource-widgets.ts', source, ts.ScriptTarget.Latest, true)
	const catalog = new Map<string, CatalogEntry>()
	const visit = (node: ts.Node) => {
		const found = readDefinition(node)
		if (found && !catalog.has(found.component)) {
			const kind = readString(found.definition, 'kind')
			catalog.set(found.component, {
				key: found.key,
				kind: isKind(kind) ? kind : undefined,
				size: readSize(found.definition),
			})
		}
		ts.forEachChild(node, visit)
	}
	visit(file)
	return catalog
}

/** One widget of `commonWidgets`, with the component file and package export it names. */
interface CommonWidget extends CatalogEntry {
	/** The component file, relative to `lib`. */
	file: string
	/** The component's export name in `components/index.ts`, such as `ResourceDoCommandWidget`. */
	name: string
}

/** The export name of each component `lib/components/index.ts` exports, keyed by file relative to `lib`. */
const readComponentExports = async (lib: string): Promise<Map<string, string>> => {
	const source = await readFile(join(lib, 'components/index.ts'), 'utf8')
	return new Map(
		[...source.matchAll(MEMBER_EXPORT)].map(([, name, file]) => [
			posix.join('components', file),
			name,
		])
	)
}

/** The `commonWidgets.widgets` object literal of `lib/common-widgets.ts`. */
const findCommonWidgetsObject = (source: string) => {
	const file = ts.createSourceFile('common-widgets.ts', source, ts.ScriptTarget.Latest, true)
	const declaration = file.statements
		.filter(ts.isVariableStatement)
		.flatMap((statement) => statement.declarationList.declarations)
		.find(
			(candidate) => ts.isIdentifier(candidate.name) && candidate.name.text === COMMON_NAMESPACE
		)
	const initializer = declaration?.initializer
	const widgets =
		initializer && ts.isObjectLiteralExpression(initializer)
			? readObject(initializer, 'widgets')
			: undefined
	if (!widgets) throw new Error('common-widgets.ts declares no commonWidgets.widgets object')
	return widgets
}

/**
 * Every widget of `commonWidgets` in `lib/common-widgets.ts`, in declaration order.
 *
 * @throws When a widget's `component` is not a default `.svelte` import, or `components/index.ts`
 * does not export its file.
 */
const readCommonWidgets = async (lib: string): Promise<CommonWidget[]> => {
	const source = await readFile(join(lib, 'common-widgets.ts'), 'utf8')
	const imports = new Map(
		[...source.matchAll(SVELTE_DEFAULT_IMPORT)].map(([, name, file]) => [name, file])
	)
	const exports = await readComponentExports(lib)
	return findCommonWidgetsObject(source)
		.properties.filter(ts.isPropertyAssignment)
		.map((property) => {
			const key = property.name.getText()
			const definition = property.initializer
			const component = ts.isObjectLiteralExpression(definition)
				? findProperty(definition, 'component')
				: undefined
			const file = component && ts.isIdentifier(component) ? imports.get(component.text) : undefined
			if (!ts.isObjectLiteralExpression(definition) || file === undefined)
				throw new Error(`common-widgets.ts: ${key} names no imported .svelte component`)
			const name = exports.get(file)
			if (name === undefined) throw new Error(`components/index.ts does not export ${file}`)
			const kind = readString(definition, 'kind')
			return { key, file, name, kind: isKind(kind) ? kind : undefined, size: readSize(definition) }
		})
}

/** The `.ts` file an import specifier names, for a relative or `#lib/` specifier. */
const resolveTypeModule = (lib: string, componentFile: string, specifier: string) => {
	const typescriptPath = (path: string) => {
		if (path.endsWith('.js')) return `${path.slice(0, -'.js'.length)}.ts`
		if (path.endsWith('.ts')) return path
		return `${path}.ts`
	}
	if (specifier.startsWith(LIB_ALIAS))
		return typescriptPath(join(lib, specifier.slice(LIB_ALIAS.length)))
	if (specifier.startsWith('./') || specifier.startsWith('../'))
		return typescriptPath(join(dirname(join(lib, componentFile)), specifier))
	return undefined
}

const readOptionalFile = async (path: string) => {
	try {
		return await readFile(path, 'utf8')
	} catch {
		return undefined
	}
}

/** The props contract of an imported props type, read from the module the component imports it from. */
const readImportedContract = async (
	lib: string,
	file: string,
	source: string,
	unresolved: { type: string; specifier?: string }
): Promise<PropsContract> => {
	const unreadablePropsError = (reason: string) =>
		new Error(`${file}: props type ${unresolved.type} ${reason}`)
	if (unresolved.specifier === undefined)
		throw unreadablePropsError('is neither declared nor imported')
	const path = resolveTypeModule(lib, file, unresolved.specifier)
	if (path === undefined)
		throw unreadablePropsError(
			`is imported from ${unresolved.specifier}, which is not a relative or #lib/ path`
		)
	const moduleSource = await readOptionalFile(path)
	if (moduleSource === undefined)
		throw unreadablePropsError(
			`is imported from ${unresolved.specifier}, which has no file at ${path}`
		)
	const contract = parseImportedProps(source, moduleSource, unresolved.type)
	if (!contract) throw unreadablePropsError(`is not an interface in ${path}`)
	return contract
}

/**
 * Parse a component file under `lib` into its doc block and props contract, following an
 * imported props type to the interface that declares it.
 *
 * @throws When the props annotation names a type that is neither a local interface nor an
 * imported interface the loader can read. The message names the file and the type.
 */
export const readComponent = async (lib: string, file: string) => {
	const source = await readFile(join(lib, file), 'utf8')
	const { unresolved, ...parsed } = parseComponentSource(source)
	if (!unresolved) return parsed
	return { ...parsed, ...(await readImportedContract(lib, file, source, unresolved)) }
}

const selectNamespaces = (namespaces: WidgetNamespace[], include: string[] | undefined) => {
	if (include === undefined) return namespaces
	const unknown = include.filter((name) => !namespaces.some((namespace) => namespace.name === name))
	if (unknown.length > 0) throw new Error(`index.ts exports no namespace ${unknown.join(', ')}`)
	return namespaces.filter((namespace) => include.includes(namespace.name))
}

/** One entry per `commonWidgets` widget, in the `common-widgets` namespace, named by its package export. */
const collectCommonEntries = async (lib: string): Promise<WidgetEntry[]> => {
	const widgets = await readCommonWidgets(lib)
	return Promise.all(
		widgets.map(async ({ file, name, ...catalog }, order) => {
			const { doc, ...contract } = await readComponent(lib, file)
			return {
				id: `${kebab(COMMON_NAMESPACE)}/${kebab(catalog.key)}`,
				doc,
				data: {
					name,
					namespace: COMMON_NAMESPACE,
					member: name,
					order,
					file,
					...catalog,
					...contract,
				},
			}
		})
	)
}

/**
 * One entry per member of each widget namespace, in `index.ts` order, each with its doc block,
 * its props contract, and its `resourceWidgets` key, kind, and size when an entry lists it.
 * Without `include`, the `commonWidgets` widgets follow, under the `commonWidgets` namespace.
 *
 * @param include Namespace names to load. Every namespace and `commonWidgets` load when it is absent.
 */
export const collectEntries = async (lib: string, include?: string[]): Promise<WidgetEntry[]> => {
	const catalog = await readCatalog(lib)
	const namespaces = selectNamespaces(await readNamespaces(lib), include)
	const entries: WidgetEntry[] = []
	for (const namespace of namespaces) {
		const members = await readMembers(lib, namespace)
		for (const [order, member] of members.entries()) {
			const name = `${namespace.name}.${member.name}`
			const { doc, ...contract } = await readComponent(lib, member.file)
			entries.push({
				id: `${kebab(namespace.name)}/${kebab(member.name)}`,
				doc,
				data: {
					name,
					namespace: namespace.name,
					member: member.name,
					order,
					file: member.file,
					...catalog.get(name),
					...contract,
				},
			})
		}
	}
	if (include === undefined) entries.push(...(await collectCommonEntries(lib)))
	return entries
}

/**
 * Loads the package's widget namespaces into a collection: one entry per namespace member,
 * with its `@component` block rendered and its props contract parsed from source. Reads
 * `src/lib`, since `svelte-package` strips the TypeScript the props table is built from.
 */
export const widgetNamespaces = ({ name, lib, include }: WidgetNamespacesOptions): Loader => {
	const dir = fileURLToPath(lib)
	return {
		name,
		schema: widgetSchema,
		async load({ store, parseData, renderMarkdown, watcher, logger }) {
			const sync = async () => {
				const entries = await collectEntries(dir, include)
				store.clear()
				for (const entry of entries) {
					const data = await parseData({ id: entry.id, data: entry.data })
					store.set({ id: entry.id, data, rendered: await renderMarkdown(entry.doc) })
				}
				logger.info(`Loaded ${entries.length} ${name} widget entries`)
			}

			await sync()

			watcher?.add(dir)
			const resync = (path: string) => {
				if (path.startsWith(dir)) void sync()
			}
			watcher?.on('change', resync)
			watcher?.on('add', resync)
			watcher?.on('unlink', resync)
		},
	}
}
