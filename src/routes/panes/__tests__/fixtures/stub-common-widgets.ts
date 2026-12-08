import type { ResourceWidgetDefinition } from '#lib/resource-widget-types.js'

import type { CommonWidgetsFixture } from './common-widgets-fixture'

import Stub from './stub-widget.svelte'

const stub: ResourceWidgetDefinition = {
	component: Stub,
	kind: 'api',
	size: { width: { min: 'xs', max: 'fill' }, height: 'sm' },
}

/** A stand-in for `commonWidgets` whose two keys draw the stub widget. */
export const commonWidgets: CommonWidgetsFixture = {
	widgets: { doCommand: stub, getStatus: stub },
}
