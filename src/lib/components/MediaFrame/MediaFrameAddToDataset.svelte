<script lang="ts">
	import type { MediaFrameAddToDataset } from './media-frame-capture'

	import AddToDatasetDialog from './AddToDatasetDialog.svelte'
	import { useMediaFrame } from './media-frame-context.svelte'

	interface Props {
		/** From `useAddToDatasetAction`, plus the host's `capture`. */
		addToDataset: MediaFrameAddToDataset
	}

	const { addToDataset }: Props = $props()

	const frame = useMediaFrame('AddToDataset')
</script>

<AddToDatasetDialog
	{addToDataset}
	blockedReason={frame.notStartedReason}
/>
