import type { ResourceName } from '@viamrobotics/sdk'
import type { ResourceWidgetsEntry } from '#lib/resource-widget-types.js'

import Loading from './loading-stub-widget.svelte'
import { stubWidgetsForResource } from './stub-widgets-for-resource'

/** `stubWidgetsForResource` with every widget swapped for one whose query `stubLoad` holds loading. */
export const stubLoadingWidgetsForResource = (
	name: ResourceName
): ResourceWidgetsEntry | undefined => {
	const entry = stubWidgetsForResource(name)
	if (!entry) return undefined
	return {
		...entry,
		widgets: Object.fromEntries(
			Object.entries(entry.widgets).map(([key, widget]) => [key, { ...widget, component: Loading }])
		),
	}
}
