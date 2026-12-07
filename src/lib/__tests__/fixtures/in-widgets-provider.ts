import type { ResourceWidget, ResourceWidgetProps } from '#lib/resource-widget-types.js'

/** The resource props, plus any the widgets take beside them, such as a board `pin`. */
export type WidgetProps = ResourceWidgetProps & Record<string, unknown>

/** A widget that renders with its own props in place of the shared `props`. */
export interface WidgetWithProps {
	component: ResourceWidget
	props: WidgetProps
}
