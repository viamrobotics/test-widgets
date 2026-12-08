import type { ResourceName } from '@viamrobotics/sdk'
import type { ResourceWidgetsEntry } from '#lib/resource-widget-types.js'

import Stub from './stub-widget.svelte'

const motorKeys = ['quickMove', 'setPower', 'setRpm', 'goFor', 'goTo', 'isMoving']

const entries: Record<string, ResourceWidgetsEntry> = {
	motor: entry(motorKeys, ['quickMove']),
	arm: entry(['jog', 'moveToPosition', 'getEndPosition'], ['jog', 'moveToPosition']),
	motion: entry(['move'], []),
}

/** A stand-in for `widgetsForResource` with a motor, an arm, and a motion entry, whatever `resourceWidgets` holds. */
export function stubWidgetsForResource({
	subtype,
}: ResourceName): ResourceWidgetsEntry | undefined {
	return Object.hasOwn(entries, subtype) ? entries[subtype] : undefined
}

function entry(keys: string[], controls: string[]): ResourceWidgetsEntry {
	return {
		widgets: Object.fromEntries(
			keys.map((key) => [
				key,
				{
					component: Stub,
					kind: controls.includes(key) ? 'control' : 'api',
					size: { width: { min: 'xs', max: 'fill' }, height: 'sm' },
				},
			])
		),
	}
}
