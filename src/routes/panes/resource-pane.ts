import type { PaneNode } from '@viamrobotics/prime-panes'
import type { ResourceName } from '@viamrobotics/sdk'
import type { ResourceWidgetDefinition, ResourceWidgetKind } from '#lib/resource-widget-types.js'

import { supportsDoCommand } from '#lib/client-map.js'
import { commonWidgets } from '#lib/common-widgets.js'
import { formatResourceAPI } from '#lib/format-resource-api.js'
import { type ResourceTriplet, ResourceTriplets } from '#lib/resource-triplet.js'
import { widgetsForResource } from '#lib/resource-widgets.js'

import { resourceWidgetTitle } from '../resource-widget-title'

/**
 * What one playground pane hosts: one widget of a resource. An `api` pane renders one RDK method,
 * so its title is the method. A `control` pane's title is its key, such as `QuickMove`.
 */
export interface ResourcePane {
	kind: ResourceWidgetKind
	resource: ResourceName
	/** The widget's key in the resource's entry. */
	key: string
	title: string
	definition: ResourceWidgetDefinition
}

/** The pane's resource API triplet, or undefined when the widgets table does not know the resource. */
export function resourcePaneAPI(pane: ResourcePane): ResourceTriplet | undefined {
	return resourceTriplet(pane.resource)
}

/**
 * One pane per widget of the resource, in the entry's order, then one per common widget. The id
 * holds the API, the name, and the key, since two resources of different APIs can share a name.
 */
export function resourcePanes(resource: ResourceName): PaneNode<ResourcePane>[] {
	const ownWidgets = widgetsForResource(resource)?.widgets ?? {}
	// A resource whose client the UI lacks, such as ML model's, would only draw the unsupported notice.
	const sharedWidgets: Record<string, ResourceWidgetDefinition> = supportsDoCommand(resource)
		? commonWidgets.widgets
		: {}

	const widgets: Record<string, ResourceWidgetDefinition> = { ...ownWidgets, ...sharedWidgets }
	const api = formatResourceAPI(resource)
	return Object.entries(widgets).map(([key, definition]) => ({
		type: 'pane',
		id: `${api}/${resource.name}::${key}`,
		data: {
			kind: definition.kind,
			resource,
			key,
			title: resourceWidgetTitle(api, key),
			definition,
		},
	}))
}

/** The method an `api` pane's breadcrumb title ends with, or undefined for a control. */
export function resourcePaneMethod(pane: ResourcePane): string | undefined {
	return pane.kind === 'api' ? pane.title : undefined
}

/** The name a pane goes by in tabs, triggers, and announcements, unique across one resource. */
export function resourcePaneLabel(pane: ResourcePane): string {
	return `${pane.resource.name} ${pane.title}`
}

function resourceTriplet(resource: ResourceName): ResourceTriplet | undefined {
	return Object.values(ResourceTriplets).find((api) => api === formatResourceAPI(resource))
}
