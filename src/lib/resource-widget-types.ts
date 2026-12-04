import type { Component } from 'svelte'

import type { WidgetSize } from './widget-size.ts'

/**
 * Every resource widget shares this prop contract. The pair is also the key into the shared state
 * `WidgetsProvider` holds, so two widgets naming the same resource share its guards.
 */
export interface ResourceWidgetProps {
	partID: string
	resourceName: string
}

/** A widget component. A widget that takes more than the shared props names them in `TProps`. */
export type ResourceWidget<TProps extends ResourceWidgetProps = ResourceWidgetProps> =
	Component<TProps>

/** The `doCommand` widget's props. It can start from saved input and report edits for a host to save. */
export interface DoCommandWidgetProps extends ResourceWidgetProps {
	/**
	 * The input text to start from, such as one a host saved. Read once, at mount. Unset, the widget
	 * starts from the input it last kept for this resource in local storage.
	 */
	initialInput?: string
	/** Called with the input text on every edit, so a host can save it. */
	onInputChange?: (input: string) => void
}

/**
 * What a widget is. `api` renders one RDK method, and its key is that method's name in camelCase.
 * `control` is bespoke and bound to no one method, such as quick move.
 */
export type ResourceWidgetKind = 'api' | 'control'

/** One of a resource's widgets, as `resourceWidgets` lists it. */
export interface ResourceWidgetDefinition<
	TProps extends ResourceWidgetProps = ResourceWidgetProps,
> {
	component: ResourceWidget<TProps>
	kind: ResourceWidgetKind
	size: WidgetSize
}

/** A resource's entry in `resourceWidgets`. */
export interface ResourceWidgetsEntry {
	/**
	 * Keyed by id: the method or control name in camelCase. A key is safe to persist. The order is
	 * the declared order, which a host's menu can keep.
	 */
	widgets: Record<string, ResourceWidgetDefinition>
}
