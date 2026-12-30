import type { Plugin } from 'vite'

interface ModuleReplacement {
	/** The plugin's name. */
	name: string
	/** How the package's own files end their import of the module, which rules out most imports early. */
	importSuffix: string
	/** Matches the resolved path of the module to replace. */
	module: RegExp
	/** The absolute path of the file that stands in for it. */
	replacement: string
}

function resolveReplacement(
	{ name, importSuffix, module, replacement }: ModuleReplacement,
	external: 'absolute' | false
): Pick<Plugin, 'name' | 'resolveId'> {
	return {
		name,
		async resolveId(source, importer, options) {
			if (importer === undefined || !source.endsWith(importSuffix)) {
				return null
			}
			const resolved = await this.resolve(source, importer, { ...options, skipSelf: true })
			return resolved !== null && module.test(resolved.id) ? { id: replacement, external } : null
		},
	}
}

/**
 * Swaps one internal module of a package for a file of the docs site.
 *
 * The dev server bundles dependencies ahead of time without the site's plugins, so the swap is
 * registered there a second time. There the replacement stays outside the bundle, since a bundled
 * copy would have its own Svelte contexts and never see the ones the previews set.
 */
export function replaceModulePlugin(options: ModuleReplacement): Plugin {
	return {
		...resolveReplacement(options, false),
		enforce: 'pre',
		config: () => ({
			optimizeDeps: {
				rolldownOptions: { plugins: [resolveReplacement(options, 'absolute')] },
			},
		}),
	}
}
