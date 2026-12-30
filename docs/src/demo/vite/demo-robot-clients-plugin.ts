import { fileURLToPath } from 'node:url'

import type { Plugin } from 'vite'

import { replaceModulePlugin } from './replace-module-plugin.ts'

/**
 * Swaps svelte-sdk's internal robot-clients hooks for the demo machine's, so `ViamProvider` serves
 * an in-memory machine instead of dialing. Every other svelte-sdk hook, and every SDK resource
 * client, runs unchanged on top of it.
 */
export function demoRobotClientsPlugin(): Plugin {
	return replaceModulePlugin({
		name: 'docs-demo-robot-clients',
		importSuffix: '/robot-clients.svelte',
		module: /\/@viamrobotics\/svelte-sdk\/dist\/hooks\/robot-clients\.svelte\.js$/u,
		replacement: fileURLToPath(new URL('../robot-clients.svelte.ts', import.meta.url)),
	})
}
