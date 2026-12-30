import { fileURLToPath } from 'node:url'

import type { Plugin } from 'vite'

import { replaceModulePlugin } from './replace-module-plugin.ts'

/**
 * Swaps prime-map's internal style resolver for the demo's, so a map on the docs site draws a
 * plain local style instead of loading OpenStreetMap or Google tiles. Every other prime-map module
 * runs unchanged.
 */
export function demoMapStylePlugin(): Plugin {
	return replaceModulePlugin({
		name: 'docs-demo-map-style',
		importSuffix: '/style-specification.js',
		module: /\/@viamrobotics\/prime-map\/dist\/providers\/style-specification\.js$/u,
		replacement: fileURLToPath(new URL('../map/demo-style-specification.ts', import.meta.url)),
	})
}
