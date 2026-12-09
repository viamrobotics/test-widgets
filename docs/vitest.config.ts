import { fileURLToPath } from 'node:url'

import { defineConfig } from 'vitest/config'

import { sharedPackagesPlugin } from './src/demo/vite/shared-packages-plugin.ts'

// The loader and table helpers are pure TypeScript over source text, so their specs run in node.
// The demo specs run the SDK's clients in node too, against the copies the docs bundle uses.
export default defineConfig({
	plugins: [sharedPackagesPlugin(fileURLToPath(new URL('..', import.meta.url)))],
	test: {
		environment: 'node',
		include: ['src/**/*.spec.ts'],
		expect: { requireAssertions: true },
	},
})
