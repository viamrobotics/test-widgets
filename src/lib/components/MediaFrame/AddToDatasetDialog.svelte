<script
	module
	lang="ts"
>
	// Initial focus goes to the first match of these, in order.
	const FOCUS_TARGET_SELECTORS = [
		'[data-autofocus]',
		'input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled])',
		'button:not([disabled]):not([aria-disabled="true"])',
	]

	const CAPTURE_FAILED = 'The frame could not be captured.'
</script>

<script lang="ts">
	import { mdiLayersTripleOutline } from '@mdi/js'
	import { Banner, Dialog, Icon } from '@viamrobotics/prime-ui'
	import { toError } from '#lib/to-error.js'

	import type { MediaFrameAddToDataset, MediaFrameCapture } from './media-frame-capture'

	import HeldBack from '../HeldBack.svelte'
	import { useReportedError } from './useReportedError.svelte'

	interface Props {
		addToDataset: MediaFrameAddToDataset
		/** Why the dialog will not open, such as while the frame shows its splash. */
		blockedReason?: string
		/** Called as the dialog opens. */
		onopen?: () => void
		/** Called as the dialog closes, by Cancel, Escape, the backdrop, or a confirmed add. */
		onclose?: () => void
	}

	const { addToDataset, blockedReason, onopen, onclose }: Props = $props()

	// Each open bumps it, so a capture that settles after its dialog closed is dropped.
	let captureRequest = 0
	const captureFailedId = $props.id()

	useReportedError(() => captureError)

	let isOpen = $state(false)
	let isPending = $state(false)
	let captured = $state.raw<MediaFrameCapture>()
	let captureError = $state<Error | null>(null)
	let confirmError = $state<Error | null>(null)
	let content = $state<HTMLElement>()

	// One live region reads the capture and the confirm, since the visible text is not live.
	const dialogStatus = $derived.by(() => {
		if (isPending) return 'Adding to dataset'
		if (!isOpen) return ''
		if (confirmError) return 'Add to dataset failed'
		if (captureError) return 'Capture failed'
		return captured ? 'Capture ready' : 'Capturing frame'
	})
	const cancelReason = $derived(isPending ? 'Wait for the frame to finish adding.' : undefined)
	const addReason = $derived.by(() => {
		if (isPending) return 'Wait for the frame to finish adding.'
		if (captured) return undefined
		if (captureError) return CAPTURE_FAILED
		return 'Wait for the frame capture to finish.'
	})
	// The preview box already shows the capture failure, so Add's description points at it.
	const addReasonId = $derived(captureError ? captureFailedId : undefined)
	const previewUrl = $derived.by(() => {
		if (!captured) return undefined
		const image = captured.preview ?? captured
		return URL.createObjectURL(
			new Blob([new Uint8Array(image.binaryData)], { type: image.mimeType })
		)
	})

	$effect(() => {
		const url = previewUrl
		if (!url) return
		return () => URL.revokeObjectURL(url)
	})

	// The host's form mounts once the capture lands, so focus is picked again then.
	$effect(() => {
		if (!content || !isOpen) return
		void captured
		for (const selector of FOCUS_TARGET_SELECTORS) {
			const target = content.querySelector<HTMLElement>(selector)
			if (target) {
				target.focus()
				return
			}
		}
	})

	async function takeCapture() {
		captureRequest += 1
		const request = captureRequest
		captureError = null
		try {
			const result = await addToDataset.captureFrame()
			if (request === captureRequest) captured = result
		} catch (error) {
			if (request === captureRequest) captureError = toError(error)
		}
	}

	function closeDialog() {
		captureRequest += 1
		isOpen = false
		captured = undefined
		confirmError = null
		onclose?.()
	}

	function setOpen(next: boolean) {
		// Cancel, Escape, and the backdrop do nothing while the host is still adding the frame.
		if (isPending) return
		if (!next) {
			closeDialog()
			return
		}

		// The trigger stays focusable while held back, so a press then is dropped here.
		if (blockedReason !== undefined) return
		isOpen = true
		onopen?.()
		void takeCapture()
	}

	async function confirm() {
		if (!captured || isPending) return
		isPending = true
		confirmError = null
		try {
			await addToDataset.onconfirm(captured, {
				partID: addToDataset.partID,
				resourceName: addToDataset.resourceName,
				methodName: addToDataset.methodName,
			})
		} catch (error) {
			confirmError = toError(error)
			return
		} finally {
			isPending = false
		}

		closeDialog()
	}
</script>

<Dialog bind:open={() => isOpen, setOpen}>
	<HeldBack reason={blockedReason}>
		{#snippet children(heldBack)}
			<Dialog.Trigger
				class="button button-compact"
				{...heldBack}
			>
				<Icon
					icon={mdiLayersTripleOutline}
					size="sm"
				/>
				Add to dataset
			</Dialog.Trigger>
		{/snippet}
	</HeldBack>
	<Dialog.Content
		class="flex w-[calc(100%-2rem)] max-w-md flex-col gap-3 overflow-y-auto"
		{@attach (node) => {
			content = node
			return () => {
				content = undefined
			}
		}}
	>
		<Dialog.Title class="text-heading text-base font-semibold">Add to dataset</Dialog.Title>

		<div
			class="bg-medium flex aspect-video w-full shrink-0 items-center justify-center overflow-hidden"
		>
			{#if previewUrl}
				<img
					class="size-full object-contain"
					src={previewUrl}
					alt="Preview of the capture from {addToDataset.resourceName}"
				/>
			{:else if captureError}
				<p
					id={captureFailedId}
					class="text-subtle-1 px-4 text-center text-xs"
				>
					{CAPTURE_FAILED}
				</p>
			{:else}
				<p class="text-subtle-1 text-xs">Capturing frame</p>
			{/if}
		</div>

		<Dialog.Description class="font-roboto-mono text-subtle-1 text-xs wrap-break-word">
			{addToDataset.resourceName} · {addToDataset.methodName}
			{#if captured}
				· {captured.mimeType}
			{/if}
		</Dialog.Description>

		{#if addToDataset.form && captured}
			<fieldset
				class="min-w-0"
				disabled={isPending}
			>
				{@render addToDataset.form({
					binaryData: captured.binaryData,
					mimeType: captured.mimeType,
					partID: addToDataset.partID,
					resourceName: addToDataset.resourceName,
					methodName: addToDataset.methodName,
				})}
			</fieldset>
		{/if}

		{#if confirmError}
			<Banner variant="danger">
				<Banner.Title>Could not add to dataset</Banner.Title>
				<Banner.Description>{confirmError.message}</Banner.Description>
			</Banner>
		{/if}

		<div class="flex justify-end gap-2">
			<HeldBack reason={cancelReason}>
				{#snippet children(heldBack)}
					<Dialog.Close
						class="button"
						{...heldBack}
					>
						Cancel
					</Dialog.Close>
				{/snippet}
			</HeldBack>
			<HeldBack
				reason={addReason}
				reasonId={addReasonId}
			>
				{#snippet children(heldBack)}
					<button
						class="button button-dark"
						type="button"
						{...heldBack}
						onclick={confirm}
					>
						{#if isPending}
							<span
								class="progress-dots"
								aria-hidden="true"
							></span>
							Adding
						{:else}
							Add
						{/if}
					</button>
				{/snippet}
			</HeldBack>
			<span
				class="sr-only"
				role="status"
			>
				{dialogStatus}
			</span>
		</div>
	</Dialog.Content>
</Dialog>
