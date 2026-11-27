import type { NamedResourceStatus } from '#lib/resource.js'

import { commonApi, robotApi } from '@viamrobotics/sdk'
import { describe, expect, it } from 'vitest'

import { sidebarGroups } from '../sidebar-groups'

const resourceStatus = (
	name: string,
	subtype: string,
	type = 'component'
): NamedResourceStatus => ({
	...new robotApi.ResourceStatus({ state: robotApi.ResourceStatus_State.READY }),
	name: new commonApi.ResourceName({ name, namespace: 'rdk', type, subtype }),
})

const RESOURCES = [
	resourceStatus('vision-1', 'vision', 'service'),
	resourceStatus('motor-2', 'motor'),
	resourceStatus('arm-1', 'arm'),
	resourceStatus('zeta', 'arm'),
	resourceStatus('motor-1', 'motor'),
	resourceStatus('builtin', 'motion', 'service'),
]

const namesByGroup = (filter?: string) =>
	sidebarGroups(RESOURCES, filter).map(({ label, resources }) => [
		label,
		resources.map(({ name }) => name.name),
	])

describe(sidebarGroups, () => {
	it('groups components before services, each sorted by subtype then name', () => {
		expect(namesByGroup()).toEqual([
			['Components', ['arm-1', 'zeta', 'motor-1', 'motor-2']],
			['Services', ['builtin', 'vision-1']],
		])
	})

	it('keeps the resources whose name or subtype holds the filter, ignoring case and spaces', () => {
		expect(namesByGroup(' MOTION ')).toEqual([['Services', ['builtin']]])
		expect(namesByGroup('-2')).toEqual([['Components', ['motor-2']]])
	})

	it('drops every group when nothing matches', () => {
		expect(namesByGroup('gripper')).toEqual([])
	})
})
