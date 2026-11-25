<script lang="ts">
	import { Progress } from '@viamrobotics/prime-ui'

	import { useSectionScope } from './section-scope-context.svelte'

	interface Props {
		/** Overrides the enclosing scope's first load, for a body that tracks its own. */
		isLoading?: boolean
	}

	const { isLoading }: Props = $props()

	const scope = useSectionScope()

	const isShown = $derived(isLoading ?? scope?.isLoading ?? false)
</script>

<!--
	An indeterminate bar on the enclosing scope's first load only, or while `isLoading` says so.
	Nothing outside a scope without it. Pinned to the top edge of the nearest positioned ancestor,
	so it takes no flow space and never shifts the layout.
-->
{#if isShown}
	<div class="absolute inset-x-0 top-0">
		<Progress label="Loading" />
	</div>
{/if}
