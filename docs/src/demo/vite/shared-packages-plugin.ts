import { join } from 'node:path'

import type { Plugin } from 'vite'

// Packages whose runtime state must be one copy across docs and `../src/lib`: Svelte contexts,
// TanStack's query client, `three`'s `instanceof`, and the SDK's message classes.
const ROOT_PACKAGES = new Set([
	'svelte',
	'three',
	'@tanstack/svelte-query',
	'@viamrobotics/svelte-sdk',
	'@viamrobotics/sdk',
])

// The demo robot client's transport must be the connect and protobuf copies the SDK itself uses.
const SDK_PACKAGES = new Set(['@connectrpc/connect', '@bufbuild/protobuf'])

// Vite marks a virtual module's id with this prefix, so it never names a package.
const VIRTUAL_MODULE_PREFIX = '\0'

function packageName(source: string): string | undefined {
	if (
		source.startsWith('.') ||
		source.startsWith('/') ||
		source.startsWith(VIRTUAL_MODULE_PREFIX)
	) {
		return undefined
	}
	const segments = source.split('/')
	const scopedLength = source.startsWith('@') ? 2 : 1
	return segments.slice(0, scopedLength).join('/')
}

/**
 * Resolves the packages docs shares with the widget library to the repo root's install, whoever
 * imports them, so the client bundle carries one copy of each. Connect and protobuf resolve to the
 * copies the SDK depends on, since the repo root does not depend on them directly.
 *
 * @param repoRoot The repo root, whose `node_modules` holds the library's dependencies.
 */
export function sharedPackagesPlugin(repoRoot: string): Plugin {
	const rootImporter = join(repoRoot, 'package.json')
	let sdkImporter: string | undefined

	return {
		name: 'docs-shared-packages',
		enforce: 'pre',
		async resolveId(source, _importer, options) {
			const name = packageName(source)
			if (name === undefined) {
				return null
			}
			const resolveOptions = { ...options, skipSelf: true }
			if (ROOT_PACKAGES.has(name)) {
				return this.resolve(source, rootImporter, resolveOptions)
			}
			if (!SDK_PACKAGES.has(name)) {
				return null
			}
			sdkImporter ??= (await this.resolve('@viamrobotics/sdk', rootImporter, resolveOptions))?.id
			return sdkImporter === undefined ? null : this.resolve(source, sdkImporter, resolveOptions)
		},
	}
}
