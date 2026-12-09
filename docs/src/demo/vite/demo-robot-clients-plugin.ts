import { fileURLToPath } from 'node:url'

import type { Plugin } from 'vite'

const ROBOT_CLIENTS_MODULE = /\/@viamrobotics\/svelte-sdk\/dist\/hooks\/robot-clients\.svelte\.js$/u

const DEMO_ROBOT_CLIENTS = fileURLToPath(new URL('../robot-clients.svelte.ts', import.meta.url))

/**
 * Swaps svelte-sdk's internal robot-clients hooks for the demo machine's, so `ViamProvider` serves
 * an in-memory machine instead of dialing. Every other svelte-sdk hook, and every SDK resource
 * client, runs unchanged on top of it.
 */
export function demoRobotClientsPlugin(): Plugin {
	return {
		name: 'docs-demo-robot-clients',
		enforce: 'pre',
		async resolveId(source, importer, options) {
			if (importer === undefined || !source.endsWith('/robot-clients.svelte')) {
				return null
			}
			const resolved = await this.resolve(source, importer, { ...options, skipSelf: true })
			return resolved !== null && ROBOT_CLIENTS_MODULE.test(resolved.id) ? DEMO_ROBOT_CLIENTS : null
		},
	}
}
