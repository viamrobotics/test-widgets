import type { NamedResourceStatus } from '#lib/resource.js'

export interface SidebarGroup {
	label: 'Components' | 'Services'
	resources: NamedResourceStatus[]
}

const GROUPS = [
	{ type: 'component', label: 'Components' },
	{ type: 'service', label: 'Services' },
] as const

const matchesFilter = ({ name }: NamedResourceStatus, needle: string) =>
	needle === '' ||
	name.name.toLowerCase().includes(needle) ||
	name.subtype.toLowerCase().includes(needle)

/**
 * The resources whose name or subtype holds the filter text, sorted by subtype then name, in a
 * Components group and a Services group. A group with no resource left drops out.
 */
export const sidebarGroups = (resources: NamedResourceStatus[], filter = ''): SidebarGroup[] => {
	const needle = filter.trim().toLowerCase()
	const sorted = resources
		.filter((resource) => matchesFilter(resource, needle))
		.toSorted(
			(a, b) =>
				a.name.subtype.localeCompare(b.name.subtype) || a.name.name.localeCompare(b.name.name)
		)
	return GROUPS.map(({ type, label }) => ({
		label,
		resources: sorted.filter(({ name }) => name.type === type),
	})).filter(({ resources: grouped }) => grouped.length > 0)
}
