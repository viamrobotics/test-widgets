<script lang="ts">
	import type { Snippet } from 'svelte'

	import Boundary from '../Boundary.svelte'
	import { useSectionLoadingSlot } from './section-loading-slot.svelte'
	import SectionLoadingBar from './SectionLoadingBar.svelte'

	interface Props {
		isLoading?: boolean
		/**
		 * @deprecated Exists only for the migration. Once every section passes it, skeleton becomes
		 * the only behavior and this prop and the body's own loading bar are removed.
		 */
		skeleton?: boolean
		children: Snippet
	}

	const { isLoading = false, skeleton = false, children }: Props = $props()

	const loadingSlot = useSectionLoadingSlot()

	$effect(() => (skeleton ? undefined : loadingSlot?.addBody(() => isLoading)))
</script>

<!--
	The children stay drawn while loading, so a held-back reason and a pressed button stay in the page.
	The section's heading draws the bar under itself. With no heading, the bar pins to the section's top edge here.
	Both are out of flow, so the children never move when it comes or goes.
-->
<div
	class="contents"
	aria-busy={isLoading}
>
	{#if !skeleton && !loadingSlot?.hasHeading}
		<SectionLoadingBar {isLoading} />
	{/if}
	<Boundary {children} />
</div>
