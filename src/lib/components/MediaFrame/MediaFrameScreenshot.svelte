<script lang="ts">
	import { mdiCameraOutline } from '@mdi/js'
	import { Icon } from '@viamrobotics/prime-ui'
	import { toError } from '#lib/to-error.js'

	import type { MediaFrameCapture } from './media-frame-capture'

	import HeldBack from '../HeldBack.svelte'
	import { useMediaFrame } from './media-frame-context.svelte'
	import { screenshotFileName } from './screenshot-file-name'
	import { useReportedError } from './use-reported-error.svelte'

	interface Props {
		/** Takes the frame to save, as bytes in their own format. */
		screenshot: () => Promise<MediaFrameCapture>
	}

	const { screenshot }: Props = $props()

	const frame = useMediaFrame('Screenshot')

	let screenshotError = $state<Error | null>(null)
	let isSaving = $state(false)

	useReportedError(() => screenshotError)

	const downloadCapture = (capture: MediaFrameCapture) => {
		const blob = new Blob([new Uint8Array(capture.binaryData)], { type: capture.mimeType })
		const url = URL.createObjectURL(blob)
		const link = document.createElement('a')
		link.href = url
		link.download = screenshotFileName(frame.label, capture.mimeType, new Date())
		link.click()
		// The browser reads the URL after the click's task, so revoking in it can cancel the save.
		setTimeout(() => URL.revokeObjectURL(url), 0)
	}

	const blockedReason = $derived(
		frame.notStartedReason ??
			(isSaving ? 'Wait for the screenshot in flight to finish.' : undefined)
	)

	const saveScreenshot = async () => {
		// A press while the capture is in flight is dropped, never queued.
		if (isSaving || frame.notStartedReason !== undefined) return
		isSaving = true
		frame.setStatus('Saving screenshot')
		try {
			downloadCapture(await screenshot())
			screenshotError = null
			frame.setStatus('Screenshot saved')
		} catch (error) {
			screenshotError = toError(error)
			frame.setStatus('Screenshot failed')
		} finally {
			isSaving = false
		}
	}
</script>

<HeldBack reason={blockedReason}>
	{#snippet children(heldBack)}
		<button
			type="button"
			class="button button-xs"
			{...heldBack}
			onclick={saveScreenshot}
		>
			{#if isSaving}
				<span
					class="progress-dots"
					aria-hidden="true"
				></span>
			{:else}
				<Icon
					icon={mdiCameraOutline}
					size="sm"
				/>
			{/if}
			Screenshot
		</button>
	{/snippet}
</HeldBack>
