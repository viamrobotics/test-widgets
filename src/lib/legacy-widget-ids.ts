import { ResourceTriplets } from './resource-triplet.ts'

/**
 * Each 0.20.0 API widget id, the `id` of an `apiWidgetsForResource` entry, by triplet. Most ids only
 * change case. Arm's `quick-move` jogged each joint with the arm's own `moveToJointPositions`, which the
 * `moveToJointPositions` control does in its Jogging mode. The `joints` control is not its match:
 * it moves through the motion service, so it needs a frame and kinematics. Arm's `manual-mode`
 * is the `manualMode` control.
 *
 * @deprecated Only for converting ids saved against 0.20.0. It will be removed in an upcoming
 * release, so convert saved ids once and store the keys.
 */
export const LEGACY_IDS_BY_TRIPLET: Readonly<
	Record<string, Readonly<Record<string, LegacyIdTarget>>>
> = {
	[ResourceTriplets.Arm]: {
		'move-to-joint-positions': 'moveToJointPositions',
		'move-to-position': 'moveToPosition',
		'quick-move': 'moveToJointPositions',
		'get-joint-positions': 'getJointPositions',
		'is-moving': 'isMoving',
		'manual-mode': 'manualMode',
		stop: 'stop',
	},
	[ResourceTriplets.AudioInput]: { 'get-properties': 'getProperties' },
	[ResourceTriplets.AudioOutput]: { 'get-properties': 'getProperties' },
	[ResourceTriplets.Base]: {
		'quick-move': 'quickMove',
		'move-straight': 'moveStraight',
		spin: 'spin',
		'set-power': 'setPower',
		'set-velocity': 'setVelocity',
		'is-moving': 'isMoving',
		stop: 'stop',
	},
	[ResourceTriplets.Encoder]: { 'get-position': 'getPosition' },
	[ResourceTriplets.Gantry]: {
		home: 'home',
		'move-to-position': 'moveToPosition',
		'quick-move': 'quickMove',
		'get-position': 'getPosition',
		'is-moving': 'isMoving',
	},
	[ResourceTriplets.Gripper]: {
		'open-grab': 'openGrab',
		'is-holding-something': 'isHoldingSomething',
		'is-moving': 'isMoving',
		open: 'open',
		grab: 'grab',
		stop: 'stop',
	},
	[ResourceTriplets.Motor]: {
		'quick-move': 'quickMove',
		'set-power': 'setPower',
		'set-rpm': 'setRpm',
		'go-for': 'goFor',
		'go-to': 'goTo',
		'is-moving': 'isMoving',
	},
	[ResourceTriplets.MovementSensor]: {
		'get-position': 'getPosition',
		'get-orientation': 'getOrientation',
		'get-compass-heading': 'getCompassHeading',
		'get-accuracy': 'getAccuracy',
	},
	[ResourceTriplets.PowerSensor]: {
		'get-voltage': 'getVoltage',
		'get-current': 'getCurrent',
		'get-power': 'getPower',
	},
	[ResourceTriplets.Servo]: {
		move: 'move',
		'quick-move': 'quickMove',
		'is-moving': 'isMoving',
		'get-position': 'getPosition',
		stop: 'stop',
	},
	[ResourceTriplets.MLModel]: { metadata: 'metadata' },
	[ResourceTriplets.Slam]: { 'get-position': 'getPosition' },
}

/**
 * The ids a host used for the methods every resource shares, such as the Viam app's test tray, which
 * 0.20.0 drew outside its registry. They apply to every triplet.
 *
 * @deprecated Only for converting ids saved against 0.20.0. It will be removed in an upcoming
 * release, so convert saved ids once and store the keys.
 */
export const LEGACY_COMMON_IDS: Readonly<Record<string, LegacyIdTarget>> = {
	'do-command': 'doCommand',
	'get-status': 'getStatus',
}

// What a 0.20.0 id became: its catalog key, or `null` for a widget with no successor.
type LegacyIdTarget = string | null

/**
 * Converts a widget id a host saved against 0.20.0 to its key in `resourceWidgets` or
 * `commonWidgets`. Pass the resource's API triplet, since the same id names a different widget on
 * each resource.
 *
 * @returns The key, or `undefined` when the id names a widget with no successor or one 0.20.0 never
 * had for that triplet.
 *
 * @example
 * widgetKeyFromLegacyId('rdk:component:motor', 'set-rpm') // 'setRpm'
 * widgetKeyFromLegacyId('rdk:component:arm', 'quick-move') // 'moveToJointPositions'
 * widgetKeyFromLegacyId('acme:component:widget', 'do-command') // 'doCommand'
 *
 * @deprecated Only for converting ids saved against 0.20.0. It will be removed in an upcoming
 * release, so convert saved ids once and store the keys.
 */
export function widgetKeyFromLegacyId(api: string, id: string): string | undefined {
	const ownTarget = targetFor(LEGACY_IDS_BY_TRIPLET[api], id)
	if (ownTarget !== undefined) return ownTarget ?? undefined
	return targetFor(LEGACY_COMMON_IDS, id) ?? undefined
}

// The id's target in `ids`, `null` for a listed id with no successor, or `undefined` when not
// listed.
function targetFor(
	ids: Readonly<Record<string, LegacyIdTarget>> | undefined,
	id: string
): LegacyIdTarget | undefined {
	return ids && Object.hasOwn(ids, id) ? ids[id] : undefined
}
