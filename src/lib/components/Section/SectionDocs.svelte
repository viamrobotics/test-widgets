<script lang="ts">
	import { mdiBookOpen } from '@mdi/js'
	import { Icon, Tooltip } from '@viamrobotics/prime-ui'

	import { useSectionScope } from './section-scope-context.svelte'

	const scope = useSectionScope()

	const href = $derived(scope?.docsHref)
	const label = $derived(scope?.method ? `${scope.method} docs` : 'Docs')
</script>

{#if href}
	<Tooltip>
		<Tooltip.Trigger class="flex shrink-0">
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
		</Tooltip.Trigger>
		<!-- The tooltip repeats the link's name, so a screen reader must not read it as a description too. -->
		<Tooltip.Content><span aria-hidden="true">{label}</span></Tooltip.Content>
	</Tooltip>
{/if}
