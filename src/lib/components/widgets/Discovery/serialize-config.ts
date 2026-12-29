import type { appRobotApi, JsonValue } from '@viamrobotics/sdk'

import { transformComponentConfig } from './transform-component-config'

const JSON_INDENT = 2

/** The JSON of a config as it is safe to add to a machine part's config. */
export function toResourceJson(config: appRobotApi.ComponentConfig): JsonValue {
	return transformComponentConfig(config).toJson()
}

/** Indents JSON for the clipboard. */
export function formatJson(value: JsonValue): string {
	return JSON.stringify(value, null, JSON_INDENT)
}
