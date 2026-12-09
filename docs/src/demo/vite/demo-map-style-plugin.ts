import { fileURLToPath } from 'node:url'

import type { Plugin } from 'vite'

const STYLE_SPECIFICATION_MODULE =
	/\/@viamrobotics\/prime-map\/dist\/providers\/style-specification\.js$/u

const DEMO_STYLE_SPECIFICATION = fileURLToPath(
	new URL('../map/demo-style-specification.ts', import.meta.url)
)

/**
 * Swaps prime-map's internal style resolver for the demo's, so a map on the docs site draws a
 * plain local style instead of loading OpenStreetMap or Google tiles. Every other prime-map module
 * runs unchanged.
 */
export function demoMapStylePlugin(): Plugin {
	return {
		name: 'docs-demo-map-style',
		enforce: 'pre',
		async resolveId(source, importer, options) {
			if (importer === undefined || !source.endsWith('/style-specification.js')) {
				return null
			}
			const resolved = await this.resolve(source, importer, { ...options, skipSelf: true })
			return resolved !== null && STYLE_SPECIFICATION_MODULE.test(resolved.id)
				? DEMO_STYLE_SPECIFICATION
				: null
		},
	}
}
