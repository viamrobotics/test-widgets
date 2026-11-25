<script lang="ts">
	import { Select } from '@viamrobotics/prime-controls'

	import type { MediaFitState } from './media-fit.svelte'

	import { isMediaFit, MEDIA_FIT_LABELS } from './media-fit'
	import { useMediaFrame } from './media-frame-context.svelte'

	interface Props {
		/** From `createMediaFit`. */
		fit: MediaFitState
	}

	const { fit }: Props = $props()

	const frame = useMediaFrame('Fit')

	const id = $props.id()
	const fitLabelId = `${id}-fit`

	// The root sizes the media box by the fit, so it reads the state from here.
	$effect.pre(() => {
		frame.setFit(fit)
		return () => frame.setFit(undefined)
	})

	const fitItems = $derived(fit.fits.map((value) => ({ value, label: MEDIA_FIT_LABELS[value] })))
	const getFit = () => fit.current
	const setFit = (next: string | undefined) => {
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
			items={fitItems}
			bind:value={getFit, setFit}
			aria-labelledby={fitLabelId}
		/>
	</div>
</div>
