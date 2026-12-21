<script lang="ts">
	import type { Snippet } from 'svelte'

	import type { MediaFitState } from './media-fit.svelte'

	import { useMediaFrame } from './media-frame-context'
	import Fit from './MediaFrameFit.svelte'

	interface Props {
		/** From `createMediaFit`. Draws the Fit select under the actions. */
		fit?: MediaFitState
		/** `MediaFrame.Screenshot`, `MediaFrame.PictureInPicture`, and `MediaFrame.AddToDataset`. */
		children?: Snippet
	}

	const { children, fit }: Props = $props()

	useMediaFrame('Actions')
</script>

<div class="flex flex-col gap-3">
	{#if children}
		<div
			aria-label="Actions"
			class="flex flex-col items-start gap-2"
			role="group"
		>
			{@render children()}
		</div>
	{/if}
	{#if fit}
		<Fit {fit} />
	{/if}
</div>
