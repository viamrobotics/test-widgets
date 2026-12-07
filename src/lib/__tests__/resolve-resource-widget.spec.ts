import { ResourceName } from '@viamrobotics/sdk'
import { describe, expect, it } from 'vitest'

import { commonWidgets } from '../common-widgets'
import { resolveResourceWidget, resourceWidgets } from '../resource-widgets'

const arm = resourceName('component', 'arm')

const generic = resourceName('component', 'generic')

const moduleDefined = resourceName('component', 'widget', 'acme')

function resourceName(type: string, subtype: string, namespace = 'rdk') {
	return new ResourceName({ namespace, type, subtype, name: `my-${subtype}` })
}

describe('resolveResourceWidget', () => {
	it("resolves a key from the resource's own entry", () => {
		expect(resolveResourceWidget(arm, 'jog')).toBe(resourceWidgets['rdk:component:arm'].widgets.jog)
	})

	it.each([
		{ label: 'a resource with an entry', resource: arm },
		{ label: 'a generic component, which has no entry', resource: generic },
		{ label: 'an API a module defines', resource: moduleDefined },
	])('resolves doCommand and getStatus for $label', ({ resource }) => {
		expect(resolveResourceWidget(resource, 'doCommand')).toBe(commonWidgets.widgets.doCommand)
		expect(resolveResourceWidget(resource, 'getStatus')).toBe(commonWidgets.widgets.getStatus)
	})

	it("returns undefined for a key neither the resource's entry nor the common widgets hold", () => {
		expect(resolveResourceWidget(arm, 'spin')).toBeUndefined()
		expect(resolveResourceWidget(generic, 'jog')).toBeUndefined()
	})

	it('reads only own keys, never one an object inherits', () => {
		expect(resolveResourceWidget(arm, 'toString')).toBeUndefined()
	})
})
