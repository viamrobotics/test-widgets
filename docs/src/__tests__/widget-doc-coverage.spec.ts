import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

import { collectEntries } from '../loaders/widgets'

const LIB = fileURLToPath(new URL('../../../src/lib/', import.meta.url))
const RESOURCE_PAGES = fileURLToPath(new URL('../content/docs/resources/', import.meta.url))

// Read independently of the loader, so a loader that drops a member shows up as a miss.
const NAMESPACE_EXPORT = /export \* as (\w+) from '\.\/([\w/-]+)\/index\.ts'/g
const MEMBER_EXPORT = /export \{ default as (\w+) \} from '\.\/[\w/-]+\.svelte'/g
const COMMON_WIDGET_KEY = /^\t\t(\w+): \{$/gm
const WIDGET_API_NAMESPACE = /<WidgetApi namespace="(\w+)"/g

/** The `namespace` value the loader gives `commonWidgets` entries, and its page's `WidgetApi`. */
const COMMON_NAMESPACE = 'commonWidgets'

/** The namespace count `src/lib/index.ts` exports today. A drop means the regex stopped matching. */
const MIN_NAMESPACES = 21
const COMMON_WIDGET_COUNT = 2

interface ExpectedMember {
	namespace: string
	/** The namespace member name, or the `commonWidgets` key. */
	member: string
}

const readNamespaceMembers = async (): Promise<Map<string, ExpectedMember[]>> => {
	const index = await readFile(join(LIB, 'index.ts'), 'utf8')
	const byNamespace = new Map<string, ExpectedMember[]>()
	for (const [, namespace, folder] of index.matchAll(NAMESPACE_EXPORT)) {
		const members = await readFile(join(LIB, folder, 'index.ts'), 'utf8')
		byNamespace.set(
			namespace,
			[...members.matchAll(MEMBER_EXPORT)].map(([, member]) => ({ namespace, member }))
		)
	}
	return byNamespace
}

const readCommonWidgetKeys = async (): Promise<ExpectedMember[]> => {
	const source = await readFile(join(LIB, 'common-widgets.ts'), 'utf8')
	return [...source.matchAll(COMMON_WIDGET_KEY)].map(([, member]) => ({
		namespace: COMMON_NAMESPACE,
		member,
	}))
}

const readPagedNamespaces = async (): Promise<Set<string>> => {
	const paged = new Set<string>()
	const folders = await readdir(RESOURCE_PAGES, { withFileTypes: true })
	for (const folder of folders.filter((entry) => entry.isDirectory())) {
		const page = await readFile(join(RESOURCE_PAGES, folder.name, 'index.mdx'), 'utf8')
		for (const [, namespace] of page.matchAll(WIDGET_API_NAMESPACE)) paged.add(namespace)
	}
	return paged
}

const namespaceMembers = await readNamespaceMembers()
const commonWidgets = await readCommonWidgetKeys()
const expected = new Map([...namespaceMembers, [COMMON_NAMESPACE, commonWidgets]])
const loading = collectEntries(LIB)
const pagedLoading = readPagedNamespaces()

/** The entry for a namespace member, or for a `commonWidgets` key. */
const findEntry = (entries: Awaited<typeof loading>, { namespace, member }: ExpectedMember) =>
	entries.find(({ data }) =>
		namespace === COMMON_NAMESPACE
			? data.namespace === namespace && data.key === member
			: data.namespace === namespace && data.member === member
	)

describe('widget doc coverage', () => {
	it('reads every namespace and both common widgets', () => {
		expect(namespaceMembers.size).toBeGreaterThanOrEqual(MIN_NAMESPACES)
		expect(commonWidgets).toHaveLength(COMMON_WIDGET_COUNT)
	})

	describe.each([...expected.keys()])('%s members', (namespace) => {
		const members = expected.get(namespace) ?? []

		it('each have a loaded entry with an @component block', async () => {
			const entries = await loading
			const misses = members
				.filter((member) => !findEntry(entries, member)?.doc.trim())
				.map(({ member }) => `${namespace}.${member}`)

			expect(members.length).toBeGreaterThan(0)
			expect(misses).toEqual([])
		})

		it("each render under the API of a resource page's WidgetApi", async () => {
			expect(await pagedLoading).toContain(namespace)
		})
	})
})
