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

// Every API widget id in `src/lib/registry.ts` at the v0.20.0 tag. Triplets with no ids are left out.
const V0_20_0_IDS: Readonly<Record<string, readonly string[]>> = {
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

const V0_20_0_CASES = Object.entries(V0_20_0_IDS).flatMap(([api, ids]) =>
	ids.map((id) => ({ api, id }))
)

const resourceOfApi = (api: string) => {
	const [namespace, type, subtype] = api.split(':')
	return new ResourceName({ namespace, type, subtype, name: 'legacy' })
}

describe('widgetKeyFromLegacyId', () => {
	it.each(V0_20_0_CASES)('lists $api $id as a key or as removed', ({ api, id }) => {
		expect(Object.hasOwn(LEGACY_IDS_BY_TRIPLET[api] ?? {}, id)).toBe(true)
	})

	it.each(V0_20_0_CASES.filter(({ api, id }) => LEGACY_IDS_BY_TRIPLET[api]?.[id] !== null))(
		'converts $api $id to a key the catalog holds',
		({ api, id }) => {
			const key = widgetKeyFromLegacyId(api, id) ?? ''

			expect(resolveResourceWidget(resourceOfApi(api), key)).toBeDefined()
		}
	)

	it('lists no id 0.20.0 did not have', () => {
		const listed = Object.entries(LEGACY_IDS_BY_TRIPLET).flatMap(([api, ids]) =>
			Object.keys(ids).map((id) => `${api} ${id}`)
		)

		expect(listed).toEqual(V0_20_0_CASES.map(({ api, id }) => `${api} ${id}`))
	})

	it('converts an id that only changes case', () => {
		expect(widgetKeyFromLegacyId(ResourceTriplets.Motor, 'set-rpm')).toBe('setRpm')
	})

	it("converts the arm's quick move, which jogged each joint, to the Joints control", () => {
		expect(widgetKeyFromLegacyId(ResourceTriplets.Arm, 'quick-move')).toBe('joints')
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
