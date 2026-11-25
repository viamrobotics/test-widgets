<script lang="ts">
	import type { Snippet } from 'svelte'

	import Boundary from '../Boundary.svelte'
	import SectionLoadingBar from './SectionLoadingBar.svelte'

	interface Props {
		children: Snippet
		isLoading?: boolean
		/**
		 * @deprecated Exists only for the migration. Once every section passes it, skeleton becomes
		 * the only behavior and this prop and the body's own loading bar are removed.
		 */
		skeleton?: boolean
	}

	const { isLoading = false, skeleton = false, children }: Props = $props()
</script>

<!--
	The children stay drawn while loading, so a held-back reason and a pressed button stay in the page.
	The bar pins to the enclosing section's top edge, out of flow, so the children never move when it comes or goes.
-->
<div
	class="contents"
	aria-busy={isLoading}
>
	{#if !skeleton}
		<SectionLoadingBar {isLoading} />
	{/if}
	<Boundary {children} />
</div>
