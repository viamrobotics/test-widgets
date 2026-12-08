<script lang="ts">
	import type { Snippet } from 'svelte'

	import type { MediaFitState } from './media-fit.svelte'

	import { useMediaFrame } from './media-frame-context'
	import Fit from './MediaFrameFit.svelte'

	interface Props {
		/** From `createMediaFit`. Draws the Fit select at the end of the row. */
		fit?: MediaFitState
		/** `MediaFrame.Screenshot`, `MediaFrame.PictureInPicture`, and `MediaFrame.AddToDataset`. */
		children?: Snippet
	}

	const { children, fit }: Props = $props()

	useMediaFrame('Actions')
</script>

<!-- The Fit select wraps onto its own line at the start when the row runs out of width. -->
<div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
	{#if children}
		<div
			aria-label="Actions"
			class="flex flex-wrap items-center gap-2"
			role="group"
		>
			{@render children()}
		</div>
	{/if}
	{#if fit}
		<Fit {fit} />
	{/if}
</div>
