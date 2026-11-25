import type { NamedMachineConfig } from './machine-config'

import { parseMachineConfigs } from './parse-machine-configs'

/** The connection fields one paste fills, before the form has a value for each. */
export type ConnectionDetails = Partial<NamedMachineConfig>

/**
 * What a paste holds: several whole machine configs, from JSON with more than one machine, or the
 * details of one machine.
 */
export type PastedConnection =
	| { kind: 'configs'; configs: NamedMachineConfig[] }
	| { kind: 'details'; details: ConnectionDetails }

const SNIPPET_FIELDS = ['host', 'apiKeyId', 'apiKeyValue', 'signalingAddress'] as const
type SnippetField = (typeof SNIPPET_FIELDS)[number]

const QUOTED = String.raw`\s*['"]([^'"]+)['"]`

// The code samples on a machine's CONNECT tab, in TypeScript and in Python.
const SNIPPET_PATTERNS: Record<SnippetField, RegExp[]> = {
	host: [
		new RegExp(String.raw`\bhost\s*[:=]${QUOTED}`),
		new RegExp(String.raw`at_address\(${QUOTED}`),
	],
	apiKeyId: [
		new RegExp(String.raw`\bauthEntity\s*:${QUOTED}`),
		new RegExp(String.raw`\bapi_key_id\s*=${QUOTED}`),
	],
	apiKeyValue: [
		new RegExp(String.raw`\bpayload\s*:${QUOTED}`),
		new RegExp(String.raw`\bapi_key\s*=${QUOTED}`),
	],
	signalingAddress: [new RegExp(String.raw`\bsignalingAddress\s*:${QUOTED}`)],
}

// The CONNECT tab prints `<API-KEY>` and `<API-KEY-ID>` until the key is shown.
const isPlaceholder = (value: string) => value.startsWith('<')

const readSnippetField = (text: string, field: SnippetField): string | undefined =>
	SNIPPET_PATTERNS[field]
		.map((pattern) => pattern.exec(text)?.[1])
		.find((value) => value !== undefined && !isPlaceholder(value))

/** The machine name a host suggests: its first label, such as `rover-main`. */
const nameFromHost = (host: string) => host.split('.')[0]

const readSnippet = (text: string): ConnectionDetails | undefined => {
	const details: ConnectionDetails = {}
	for (const field of SNIPPET_FIELDS) {
		const value = readSnippetField(text, field)
		if (value !== undefined) details[field] = value
	}
	if (Object.keys(details).length === 0) return undefined
	if (details.host) details.name = nameFromHost(details.host)
	return details
}

/**
 * Reads machine connection details from pasted text: a code sample from a machine's CONNECT tab,
 * one machine config as JSON, or a whole `VITE_PLAYGROUND_ROBOTS` value.
 *
 * @returns Undefined when the text holds no connection detail.
 */
export const readPastedConnection = (text: string): PastedConnection | undefined => {
	const configs = parseMachineConfigs(text)
	if (configs && configs.length > 1) return { kind: 'configs', configs }

	const [config] = configs ?? []
	if (config) return { kind: 'details', details: config }

	const details = readSnippet(text)
	return details && { kind: 'details', details }
}
