import type { NamedResourceStatus } from '#lib/resource.js'

const GROUPS = [
	{ type: 'component', label: 'Components' },
	{ type: 'service', label: 'Services' },
] as const

export interface SidebarGroup {
	label: 'Components' | 'Services'
	resources: NamedResourceStatus[]
}

/**
 * The resources whose name or subtype holds the filter text, sorted by subtype then name, in a
 * Components group and a Services group. A group with no resource left drops out.
 */
export function sidebarGroups(resources: NamedResourceStatus[], filter = ''): SidebarGroup[] {
	const needle = filter.trim().toLowerCase()
	const sorted = resources
		.filter((resource) => matchesFilter(resource, needle))
		.toSorted(
			(a, b) =>
				a.name.subtype.localeCompare(b.name.subtype) || a.name.name.localeCompare(b.name.name)
		)

	const groups: SidebarGroup[] = []
	for (const { type, label } of GROUPS) {
		const grouped = sorted.filter(({ name }) => name.type === type)
		if (grouped.length > 0) groups.push({ label, resources: grouped })
	}
	return groups
}

function matchesFilter({ name }: NamedResourceStatus, needle: string) {
	return (
		needle === '' ||
		name.name.toLowerCase().includes(needle) ||
		name.subtype.toLowerCase().includes(needle)
	)
}
