import type { NamedResourceStatus } from '#lib/resource.js'

import { commonApi, robotApi } from '@viamrobotics/sdk'
import { describe, expect, it } from 'vitest'

import { sidebarGroups } from '../sidebar-groups'

const resourceList = [
	resourceStatus('vision-1', 'vision', 'service'),
	resourceStatus('motor-2', 'motor'),
	resourceStatus('arm-1', 'arm'),
	resourceStatus('zeta', 'arm'),
	resourceStatus('motor-1', 'motor'),
	resourceStatus('builtin', 'motion', 'service'),
]

function resourceStatus(name: string, subtype: string, type = 'component'): NamedResourceStatus {
	return {
		...new robotApi.ResourceStatus({ state: robotApi.ResourceStatus_State.READY }),
		name: new commonApi.ResourceName({ name, namespace: 'rdk', type, subtype }),
	}
}

function namesByGroup(filter?: string) {
	const names: [groupName: string, resourceNames: string[]][] = []
	for (const { label, resources } of sidebarGroups(resourceList, filter)) {
		names.push([label, resources.map(({ name }) => name.name)])
	}
	return names
}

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
