import { docsLoader } from '@astrojs/starlight/loaders'
import { docsSchema } from '@astrojs/starlight/schema'
import { defineCollection } from 'astro:content'

import { widgetNamespaces } from './loaders/widgets'

export const collections = {
	docs: defineCollection({ loader: docsLoader(), schema: docsSchema() }),
	widgets: defineCollection({
		loader: widgetNamespaces({
			name: 'widgets',
			lib: new URL('../../src/lib/', import.meta.url),
		}),
	}),
}
