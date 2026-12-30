import { fileURLToPath } from 'node:url'

import starlight from '@astrojs/starlight'
import svelte from '@astrojs/svelte'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'astro/config'
import remarkGfm from 'remark-gfm'
import starlightThemeNova from 'starlight-theme-nova'

import { sidebarPages } from './sidebar-pages.mjs'
import { clientOnlyDemoPlugin } from './src/demo/vite/client-only-demo-plugin.ts'
import { demoMapStylePlugin } from './src/demo/vite/demo-map-style-plugin.ts'
import { demoRobotClientsPlugin } from './src/demo/vite/demo-robot-clients-plugin.ts'
import { sharedPackagesPlugin } from './src/demo/vite/shared-packages-plugin.ts'

// `build:app` derives the playground's `BASE_PATH` from this value, so it must end in a slash.
const base = process.env.DOCS_BASE ?? '/test-widgets/'
if (!base.startsWith('/') || !base.endsWith('/')) {
	throw new Error(`DOCS_BASE must start and end with "/", got "${base}"`)
}
const site = process.env.DOCS_SITE ?? 'https://viamrobotics.github.io'

// Without this, the Svelte integration bundles `svelte` for the dev server's own code, and Astro then
// answers every page with a 500. The live previews are `client:only`, so the server never renders Svelte.
const SERVER_ENVIRONMENT = { optimizeDeps: { exclude: ['svelte'] } }

export default defineConfig({
	site,
	base,
	redirects: {
		'/recipes/arm/': `${base}resources/arm/`,
		'/recipes/audio-input/': `${base}resources/audio-input/`,
		'/recipes/audio-output/': `${base}resources/audio-output/`,
		'/recipes/base/': `${base}resources/base/`,
		'/recipes/board/': `${base}resources/board/`,
		'/recipes/button/': `${base}resources/button/`,
		'/recipes/camera/': `${base}resources/camera/`,
		'/recipes/chat-model/': `${base}resources/chat-model/`,
		'/recipes/discovery/': `${base}resources/discovery/`,
		'/recipes/encoder/': `${base}resources/encoder/`,
		'/recipes/gantry/': `${base}resources/gantry/`,
		'/recipes/gripper/': `${base}resources/gripper/`,
		'/recipes/input-controller/': `${base}resources/input-controller/`,
		'/recipes/ml-model/': `${base}resources/ml-model/`,
		'/recipes/motion/': `${base}resources/motion/`,
		'/recipes/motor/': `${base}resources/motor/`,
		'/recipes/movement-sensor/': `${base}resources/movement-sensor/`,
		'/recipes/power-sensor/': `${base}resources/power-sensor/`,
		'/recipes/sensor/': `${base}resources/sensor/`,
		'/recipes/servo/': `${base}resources/servo/`,
		'/recipes/slam/': `${base}resources/slam/`,
		'/recipes/state-machine/': `${base}resources/state-machine/`,
		'/recipes/switch/': `${base}resources/switch/`,
		'/recipes/task/': `${base}resources/task/`,
		'/recipes/vision/': `${base}resources/vision/`,
	},
	markdown: {
		remarkPlugins: [remarkGfm],
	},
	integrations: [
		svelte({
			// Runes everywhere outside node_modules, as the root app compiles `src/lib` and the recipes.
			dynamicCompileOptions: ({ filename }) =>
				filename.includes('node_modules') ? undefined : { runes: true },
		}),
		starlight({
			plugins: [starlightThemeNova()],
			title: 'Viam Test Widgets',
			description: 'Svelte test widgets for interacting with Viam machines.',
			social: [
				{
					icon: 'github',
					label: 'GitHub',
					href: 'https://github.com/viamrobotics/test-widgets',
				},
			],
			components: { Head: './src/components/Head.astro' },
			customCss: [
				'@fontsource-variable/roboto-mono',
				'@fontsource-variable/public-sans',
				'./src/tailwind.css',
			],
			sidebar: [
				{ label: 'Introduction', link: '/' },
				{ label: 'Migrating from 0.x', link: '/migrating/' },
				{ label: 'Getting started', link: '/getting-started/' },
				{ label: 'Guides', items: [{ autogenerate: { directory: 'guides' } }] },
				{ label: 'Resources', items: sidebarPages('resources') },
				{ label: 'Playground', link: '/playground/' },
			],
		}),
	],
	vite: {
		plugins: [
			tailwindcss(),
			sharedPackagesPlugin(fileURLToPath(new URL('..', import.meta.url))),
			demoRobotClientsPlugin(),
			demoMapStylePlugin(),
			clientOnlyDemoPlugin(),
		],
		environments: {
			ssr: SERVER_ENVIRONMENT,
			astro: SERVER_ENVIRONMENT,
		},
		resolve: {
			alias: [
				// The resource pages print the playground's recipe components byte for byte, and mount them live.
				{
					find: '$recipes',
					replacement: fileURLToPath(new URL('../src/routes/recipes', import.meta.url)),
				},
				// The recipes import the package by name, as the root vite.config.ts resolves it.
				{
					find: /^@viamrobotics\/test-widgets$/u,
					replacement: fileURLToPath(new URL('../src/lib/index.ts', import.meta.url)),
				},
			],
		},
	},
})
