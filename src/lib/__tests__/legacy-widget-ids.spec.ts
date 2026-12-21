import { ResourceName } from '@viamrobotics/sdk'
import { describe, expect, it } from 'vitest'

import { commonWidgets } from '../common-widgets'
import {
	LEGACY_COMMON_IDS,
	LEGACY_IDS_BY_TRIPLET,
	widgetKeyFromLegacyId,
} from '../legacy-widget-ids'
import { ResourceTriplets } from '../resource-triplet'
import { resolveResourceWidget } from '../resource-widgets'

const registryIdsAtV0200Tag: Readonly<Record<string, readonly string[]>> = {
	[ResourceTriplets.Arm]: [
		'move-to-joint-positions',
		'move-to-position',
		'quick-move',
		'get-joint-positions',
		'is-moving',
		'manual-mode',
		'stop',
	],
	[ResourceTriplets.AudioInput]: ['get-properties'],
	[ResourceTriplets.AudioOutput]: ['get-properties'],
	[ResourceTriplets.Base]: [
		'quick-move',
		'move-straight',
		'spin',
		'set-power',
		'set-velocity',
		'is-moving',
		'stop',
	],
	[ResourceTriplets.Encoder]: ['get-position'],
	[ResourceTriplets.Gantry]: [
		'home',
		'move-to-position',
		'quick-move',
		'get-position',
		'is-moving',
	],
	[ResourceTriplets.Gripper]: [
		'open-grab',
		'is-holding-something',
		'is-moving',
		'open',
		'grab',
		'stop',
	],
	[ResourceTriplets.Motor]: ['quick-move', 'set-power', 'set-rpm', 'go-for', 'go-to', 'is-moving'],
	[ResourceTriplets.MovementSensor]: [
		'get-position',
		'get-orientation',
		'get-compass-heading',
		'get-accuracy',
	],
	[ResourceTriplets.PowerSensor]: ['get-voltage', 'get-current', 'get-power'],
	[ResourceTriplets.Servo]: ['move', 'quick-move', 'is-moving', 'get-position', 'stop'],
	[ResourceTriplets.MLModel]: ['metadata'],
	[ResourceTriplets.Slam]: ['get-position'],
}

const v0200Cases = collectV0200Cases()

function collectV0200Cases() {
	const cases: { api: string; id: string }[] = []
	for (const [api, ids] of Object.entries(registryIdsAtV0200Tag)) {
		for (const id of ids) cases.push({ api, id })
	}
	return cases
}

function collectLegacyIds() {
	const listed: string[] = []
	for (const [api, ids] of Object.entries(LEGACY_IDS_BY_TRIPLET)) {
		for (const id of Object.keys(ids)) listed.push(`${api} ${id}`)
	}
	return listed
}

function resourceOfApi(api: string) {
	const [namespace, type, subtype] = api.split(':')
	return new ResourceName({ namespace, type, subtype, name: 'legacy' })
}

describe('widgetKeyFromLegacyId', () => {
	it.each(v0200Cases)('lists $api $id as a key or as removed', ({ api, id }) => {
		expect(Object.hasOwn(LEGACY_IDS_BY_TRIPLET[api] ?? {}, id)).toBe(true)
	})

	it.each(v0200Cases.filter(({ api, id }) => LEGACY_IDS_BY_TRIPLET[api]?.[id] !== null))(
		'converts $api $id to a key the catalog holds',
		({ api, id }) => {
			const key = widgetKeyFromLegacyId(api, id) ?? ''

			expect(resolveResourceWidget(resourceOfApi(api), key)).toBeDefined()
		}
	)

	it('lists no id 0.20.0 did not have', () => {
		const listed = collectLegacyIds()

		expect(listed).toEqual(v0200Cases.map(({ api, id }) => `${api} ${id}`))
	})

	it('converts an id that only changes case', () => {
		expect(widgetKeyFromLegacyId(ResourceTriplets.Motor, 'set-rpm')).toBe('setRpm')
	})

	it("converts the arm's quick move, which called moveToJointPositions, to that control", () => {
		expect(widgetKeyFromLegacyId(ResourceTriplets.Arm, 'quick-move')).toBe('moveToJointPositions')
	})

	it('converts the shared DoCommand and GetStatus ids for any triplet, a module API included', () => {
		expect(widgetKeyFromLegacyId('acme:component:widget', 'do-command')).toBe('doCommand')
		expect(widgetKeyFromLegacyId(ResourceTriplets.Arm, 'get-status')).toBe('getStatus')
		expect(Object.values(LEGACY_COMMON_IDS)).toEqual(Object.keys(commonWidgets.widgets))
	})

	it('returns undefined for an id 0.20.0 never had on that triplet', () => {
		expect(widgetKeyFromLegacyId(ResourceTriplets.Camera, 'quick-move')).toBeUndefined()
		expect(widgetKeyFromLegacyId('acme:component:widget', 'stop')).toBeUndefined()
	})
})
