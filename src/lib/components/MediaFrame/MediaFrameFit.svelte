<script lang="ts">
	import { Select } from '@viamrobotics/prime-controls'

	import type { MediaFitState } from './media-fit.svelte'

	import { isMediaFit, MEDIA_FIT_LABELS } from './media-fit'
	import { useMediaFrame } from './media-frame-context'

	interface Props {
		/** From `createMediaFit`. */
		fit: MediaFitState
	}

	const { fit }: Props = $props()

	const id = $props.id()
	const fitLabelId = `${id}-fit`

	const frame = useMediaFrame('Fit')

	const fitItems = $derived(fit.fits.map((value) => ({ value, label: MEDIA_FIT_LABELS[value] })))

	// The root sizes the media box by the fit, so it reads the state from here.
	$effect.pre(() => {
		frame.setFit(fit)
		return () => frame.setFit(undefined)
	})

	function setFit(next: string | undefined) {
		if (isMediaFit(next)) fit.current = next
	}
</script>

<div class="flex items-center gap-2">
	<span
		id={fitLabelId}
		class="control-label shrink-0"
	>
		Fit
	</span>
	<div class="max-w-50 min-w-0 flex-1">
		<Select
			bind:value={() => fit.current, setFit}
			aria-labelledby={fitLabelId}
			items={fitItems}
		/>
	</div>
</div>
