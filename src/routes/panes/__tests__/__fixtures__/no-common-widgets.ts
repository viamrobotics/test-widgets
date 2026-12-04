import type { ResourceWidgetDefinition } from '#lib/resource-widget-types.js'

/** A stand-in for `commonWidgets` with none, for specs that count only a stub entry's panes. */
export const commonWidgets: { widgets: Record<string, ResourceWidgetDefinition> } = { widgets: {} }
