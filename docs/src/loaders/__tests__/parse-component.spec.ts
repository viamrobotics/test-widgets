import { describe, expect, it } from 'vitest'

import { parseComponentSource, parseImportedProps } from '../parse-component'

const component = `<!--
@component
A thing. See [\`Field\`](../Field/Field.svelte).

\`\`\`svelte
<Thing bind:value />
\`\`\`
-->
<script lang="ts">
  import type { HTMLInputAttributes } from 'svelte/elements';

  interface Props extends Omit<HTMLInputAttributes, 'value'> {
    /** Current value. */
    value?: string;

    /** Contextual state. @default 'none' */
    state?: 'none' | 'error';

    /** Dim it. */
    disabled?: boolean;

    'aria-describedby'?: string;
  }

  let {
    value = $bindable(''),
    state,
    disabled = false,
    'aria-describedby': describedBy,
    ...restProps
  }: Props = $props();
</script>

<input {...restProps} />
`

describe('parseComponentSource', () => {
	const parsed = parseComponentSource(component)

	it('lifts the @component block without its marker', () => {
		expect(parsed.doc.startsWith('A thing.')).toBe(true)
		expect(parsed.doc).toContain('```svelte')
	})

	it('records the Props extends clause and leaves nothing unresolved', () => {
		expect(parsed.extends).toBe("Omit<HTMLInputAttributes, 'value'>")
		expect(parsed.unresolved).toBeUndefined()
	})

	it("reads each prop's JSDoc description", () => {
		expect(parsed.props.find((prop) => prop.name === 'value')?.description).toBe('Current value.')
	})

	it('prefers an @default tag over the destructuring default', () => {
		expect(parsed.props.find((prop) => prop.name === 'state')?.default).toBe("'none'")
	})

	it('falls back to the destructuring default', () => {
		expect(parsed.props.find((prop) => prop.name === 'disabled')?.default).toBe('false')
	})

	it('reads the default from inside $bindable and marks the prop bindable', () => {
		const value = parsed.props.find((prop) => prop.name === 'value')
		expect(value?.bindable).toBe(true)
		expect(value?.default).toBe("''")
	})

	it('unquotes a quoted prop name', () => {
		expect(parsed.props.map((prop) => prop.name)).toContain('aria-describedby')
	})

	it('reads the table from the local interface of an intersection and keeps the full annotation', () => {
		const intersection = parseComponentSource(`<script lang="ts">
interface Props {
  title?: string;
  size?: number;
}
type Name = { title: string };
const { size }: Props & Name = $props();
</script>`)

		expect(intersection.unresolved).toBeUndefined()
		expect(intersection.propsType).toBe('Props & Name')
		expect(intersection.props.map((prop) => prop.name)).toEqual(['title', 'size'])
	})
})

describe('parseComponentSource given a props type it does not declare', () => {
	it('returns the type and the specifier of the import naming it', () => {
		const parsed = parseComponentSource(`<script lang="ts">
import type { EntryProps } from './entry-props'
const { name }: EntryProps = $props()
</script>`)

		expect(parsed.propsType).toBe('EntryProps')
		expect(parsed.unresolved).toEqual({ type: 'EntryProps', specifier: './entry-props' })
	})

	it('returns the exported name of an aliased import', () => {
		const parsed = parseComponentSource(`<script lang="ts">
import { type EntryProps as Local } from '#lib/entry-props.js'
const { name }: Local = $props()
</script>`)

		expect(parsed.unresolved).toEqual({ type: 'EntryProps', specifier: '#lib/entry-props.js' })
	})

	it('reads a generic annotation by its type name', () => {
		const parsed = parseComponentSource(`<script lang="ts">
import type { WrapperProps } from './wrapper-props'
const { child }: WrapperProps<TProps> = $props()
</script>`)

		expect(parsed.unresolved).toEqual({ type: 'WrapperProps', specifier: './wrapper-props' })
	})

	it('returns the type without a specifier when no import names it', () => {
		const parsed = parseComponentSource(
			`<script lang="ts">\nconst { children }: Select.TriggerProps = $props();\n</script>`
		)

		expect(parsed.unresolved).toEqual({ type: 'Select.TriggerProps' })
	})
})

describe('parseImportedProps', () => {
	const source = `<script lang="ts">
import type { EntryProps } from './entry-props'
let { name = 'pin', value = $bindable(3) }: EntryProps = $props()
</script>`

	const module = `export interface EntryProps extends BaseProps {
	/** The pin it reads. */
	name: string
	/** The level. @default 0 */
	value?: number
}`

	it('reads the members and extends clause of the named interface', () => {
		const contract = parseImportedProps(source, module, 'EntryProps')

		expect(contract?.extends).toBe('BaseProps')
		expect(contract?.props.map(({ name, description }) => ({ name, description }))).toEqual([
			{ name: 'name', description: 'The pin it reads.' },
			{ name: 'value', description: 'The level.' },
		])
	})

	it("takes bindables and destructuring defaults from the component's $props call", () => {
		const contract = parseImportedProps(source, module, 'EntryProps')

		expect(
			contract?.props.map(({ bindable, default: fallback }) => ({ bindable, fallback }))
		).toEqual([
			{ bindable: false, fallback: "'pin'" },
			{ bindable: true, fallback: '0' },
		])
	})

	it('returns undefined when the module declares no interface of that name', () => {
		expect(
			parseImportedProps(source, 'export type EntryProps = { name: string }', 'EntryProps')
		).toBeUndefined()
	})
})

describe('parseComponentSource edge cases', () => {
	it('returns an empty doc when the component has no @component block', () => {
		const parsed = parseComponentSource(
			`<!-- just a note -->\n<script lang="ts">\ninterface Props { a?: string }\nlet { a }: Props = $props();\n</script>`
		)

		expect(parsed.doc).toBe('')
	})

	it('reads props from the script that calls $props, past a module script', () => {
		const parsed = parseComponentSource(`<script lang="ts" module>
export const FLAG = 1;
</script>
<script lang="ts">
interface Props {
  size?: number;
}
let { size }: Props = $props();
</script>`)

		expect(parsed.props.map((prop) => prop.name)).toEqual(['size'])
		expect(parsed.propsType).toBe('Props')
	})

	it('reads the annotation past a renamed prop on the same line', () => {
		const parsed = parseComponentSource(`<script lang="ts">
interface Props {
  pin: string;
}
const { pin: sharedPin }: Props = $props()
</script>`)

		expect(parsed.propsType).toBe('Props')
		expect(parsed.props.map((prop) => prop.name)).toEqual(['pin'])
	})

	it('reports no props type when the component never calls $props', () => {
		const parsed = parseComponentSource(`<script lang="ts">\nconst a = 1;\n</script>`)

		expect(parsed.propsType).toBeUndefined()
		expect(parsed.unresolved).toBeUndefined()
		expect(parsed.props).toEqual([])
	})

	it('records optionality and the verbatim type text of each prop', () => {
		const parsed = parseComponentSource(`<script lang="ts">
interface Props {
  required: string;
  optional?: 'a' | 'b';
  noType?;
}
let { required }: Props = $props();
</script>`)

		expect(parsed.props.map(({ name, type, optional }) => ({ name, type, optional }))).toEqual([
			{ name: 'required', type: 'string', optional: false },
			{ name: 'optional', type: "'a' | 'b'", optional: true },
			{ name: 'noType', type: 'unknown', optional: true },
		])
	})

	it('joins multiple extended types and leaves bindable false on plain props', () => {
		const parsed = parseComponentSource(`<script lang="ts">
interface Props extends A, Omit<B, 'x'> {
  plain?: number;
}
let { plain = 3 }: Props = $props();
</script>`)

		expect(parsed.extends).toBe("A, Omit<B, 'x'>")
		expect(parsed.props[0].bindable).toBe(false)
		expect(parsed.props[0].default).toBe('3')
	})

	it('leaves default undefined when a prop has neither tag nor destructuring default', () => {
		const parsed = parseComponentSource(`<script lang="ts">
interface Props {
  tone?: string;
}
let { tone }: Props = $props();
</script>`)

		expect(parsed.props[0].default).toBeUndefined()
	})

	it('leaves a bindable with no fallback without a default', () => {
		const parsed = parseComponentSource(`<script lang="ts">
interface Props {
  value?: string;
}
let { value = $bindable() }: Props = $props();
</script>`)

		expect(parsed.props[0].bindable).toBe(true)
		expect(parsed.props[0].default).toBeUndefined()
	})
})
