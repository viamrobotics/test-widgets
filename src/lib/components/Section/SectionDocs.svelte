<script lang="ts">
	import { mdiBookOpen } from '@mdi/js'
	import { Icon } from '@viamrobotics/prime-ui'

	import { useSectionScope } from './section-scope-context.svelte'

	const scope = useSectionScope()

	const href = $derived(scope?.docsHref)
	const label = $derived(scope?.method ? `${scope.method} docs` : 'Docs')
</script>

{#if href}
	<a
		aria-label={label}
		class="icon-button size-6"
		{href}
		target="_blank"
		rel="noopener noreferrer external"
	>
		<Icon
			icon={mdiBookOpen}
			size="sm"
		/>
	</a>
{/if}
