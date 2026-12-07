import { PowerMode } from '@viamrobotics/sdk'

import { NORMAL_ITEM, OFFLINE_DEEP_ITEM } from './board-power-mode'

export const NANOS_PER_SECOND = 1_000_000_000

const UNSPECIFIED_ITEM = 'unspecified'

export const MODE_ITEMS = [
	{ value: UNSPECIFIED_ITEM, label: 'Unspecified' },
	{ value: NORMAL_ITEM, label: 'Normal' },
	{ value: OFFLINE_DEEP_ITEM, label: 'Offline deep' },
]

export const powerModeByItem = new Map([
	[UNSPECIFIED_ITEM, PowerMode.UNSPECIFIED],
	[NORMAL_ITEM, PowerMode.NORMAL],
	[OFFLINE_DEEP_ITEM, PowerMode.OFFLINE_DEEP],
])
