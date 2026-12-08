import { defineConfig } from 'vitest/config'

// The loader and table helpers are pure TypeScript over source text, so their specs run in node.
export default defineConfig({
	test: {
		environment: 'node',
		include: ['src/**/*.spec.ts'],
		expect: { requireAssertions: true },
	},
})
