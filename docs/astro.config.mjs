import { fileURLToPath } from 'node:url'

import starlight from '@astrojs/starlight'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'astro/config'
import remarkGfm from 'remark-gfm'
import starlightThemeNova from 'starlight-theme-nova'

// `build:app` derives the playground's `BASE_PATH` from this value, so it must end in a slash.
const base = process.env.DOCS_BASE ?? '/test-widgets/'
if (!base.startsWith('/') || !base.endsWith('/')) {
	throw new Error(`DOCS_BASE must start and end with "/", got "${base}"`)
}
const site = process.env.DOCS_SITE ?? 'https://viamrobotics.github.io'

export default defineConfig({
	site,
	base,
	markdown: {
		remarkPlugins: [remarkGfm],
	},
	integrations: [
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
			customCss: [
				'@fontsource-variable/roboto-mono',
				'@fontsource-variable/public-sans',
				'./src/tailwind.css',
			],
			sidebar: [
				{ label: 'Introduction', link: '/' },
				{ label: 'Getting started', link: '/getting-started/' },
				{ label: 'Recipes', items: [{ autogenerate: { directory: 'recipes' } }] },
				{ label: 'Playground', link: '/playground/' },
			],
		}),
	],
	vite: {
		plugins: [tailwindcss()],
		resolve: {
			// The recipe pages print the playground's recipe components byte for byte.
			alias: { $recipes: fileURLToPath(new URL('../src/routes/recipes', import.meta.url)) },
		},
	},
})
