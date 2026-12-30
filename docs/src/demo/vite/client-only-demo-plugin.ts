import { fileURLToPath } from 'node:url'

import type { Plugin } from 'vite'

const DEMO_MACHINE = fileURLToPath(new URL('../DemoMachine.svelte', import.meta.url))

/**
 * Gives the dev server an empty `DemoMachine.svelte`, while the browser gets the real one. The
 * previews are `client:only`, so the server never renders them, but in dev it still imports them.
 * That import pulls in the whole widget library, whose packages ship `.svelte` files Node cannot
 * load.
 */
export function clientOnlyDemoPlugin(): Plugin {
	return {
		name: 'docs-demo-client-only',
		apply: 'serve',
		enforce: 'pre',
		applyToEnvironment: (environment) => environment.name !== 'client',
		load: (id) => (id === DEMO_MACHINE ? '<!-- Drawn in the browser only. -->' : null),
	}
}
