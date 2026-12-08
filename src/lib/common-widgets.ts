import type { DoCommandWidgetProps, ResourceWidgetDefinition } from './resource-widget-types.ts'

import ResourceDoCommand from './components/widgets/DoCommand/ResourceDoCommand.svelte'
import ResourceGetStatus from './components/widgets/GetStatus/ResourceGetStatus.svelte'

/**
 * The widgets for the methods every resource API shares, keyed like a `resourceWidgets` entry. They
 * apply to any resource, one with its own entry or not. A resource whose client the UI does not
 * hold, such as an ML model service or an API a module defines, draws a notice that the method is
 * not supported in the UI.
 */
export const commonWidgets: CommonWidgetsEntry = {
	widgets: {
		doCommand: {
			component: ResourceDoCommand,
			kind: 'api',
			size: { width: { min: 'xs', max: '4xl' }, height: 'lg' },
		},
		getStatus: {
			component: ResourceGetStatus,
			kind: 'api',
			size: { width: { min: 'xs', max: '2xl' }, height: 'lg' },
		},
	},
}

/** A key of `commonWidgets`. */
export type CommonWidgetKey = keyof CommonWidgetsEntry['widgets']

// The declared type of `commonWidgets`, so the emitted `.d.ts` names `doCommand`'s extra props.
interface CommonWidgetsEntry {
	widgets: {
		doCommand: ResourceWidgetDefinition<DoCommandWidgetProps>
		getStatus: ResourceWidgetDefinition
	}
}

/** Whether `key` names one of `commonWidgets`. */
export function isCommonWidgetKey(key: string): key is CommonWidgetKey {
	return Object.hasOwn(commonWidgets.widgets, key)
}
