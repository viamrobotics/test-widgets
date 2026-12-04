import type { ResourceWidgetDefinition } from '#lib/resource-widget-types.js'

import Stub from './stub-widget.svelte'

const stub: ResourceWidgetDefinition = {
	component: Stub,
	kind: 'api',
	size: { width: { min: 'xs', max: 'fill' }, height: 'sm' },
}

/** A stand-in for `commonWidgets` whose two keys draw the stub widget. */
export const commonWidgets: { widgets: Record<string, ResourceWidgetDefinition> } = {
	widgets: { doCommand: stub, getStatus: stub },
}
