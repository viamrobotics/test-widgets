<script lang="ts">
	import type { ResourceTriplet } from '#lib/resource-triplet.js'

	import { apiDocsHref } from '#lib/api-docs-href.js'

	import { useSectionScope } from './section-scope-context.svelte'

	interface Props {
		/**
		 * RDK method name in PascalCase. Leave it out to read the enclosing `Section.Scope`'s method,
		 * or its title when it hosts a control that calls no single method.
		 */
		method?: string
		/**
		 * With `method`, renders the name as a link to its docs.
		 *
		 * @deprecated Render `Section.Docs` inside a `Section.Scope` instead. It will be removed in an
		 * upcoming release.
		 */
		api?: ResourceTriplet
	}

	const { method, api }: Props = $props()

	const scope = useSectionScope()

	const name = $derived(method ?? scope?.method ?? scope?.title)

	// Method names are the camelCase form of the PascalCase heading (GetPosition → getPosition).
	const href = $derived(
		method && api ? apiDocsHref(api, method.charAt(0).toLowerCase() + method.slice(1)) : undefined
	)
</script>

{#if href}
	<a
		class="decoration-gray-5 hover:decoration-default font-mono underline underline-offset-3"
		{href}
		target="_blank"
		rel="noopener noreferrer external"
	>
		{name}
	</a>
{:else if name}
	<span class="font-mono">{name}</span>
{/if}
