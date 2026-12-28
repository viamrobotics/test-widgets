<!--
@component
Streams audio from the microphone with `getAudio` for the set duration, or until Stop when the duration is 0, and reads out the totals and the last chunk. It takes a codec from the codecs `getProperties` reports, a duration, and an optional previous timestamp. It is a read, so it joins no conflict group. Its fields lock and a second capture is held back only while its own capture runs. It plays nothing, so it needs no browser permission.
-->
<script
	module
	lang="ts"
>
	const DURATION_HINT = 'Enter a duration of 0 or more.'
	const TIMESTAMP_HINT = 'Enter the previous timestamp as whole nanoseconds.'
</script>

<script lang="ts">
	import { mdiDownload, mdiPlayCircleOutline, mdiStopCircleOutline } from '@mdi/js'
	import { NumberField, Select, TextField } from '@viamrobotics/prime-controls'
	import { Hint, Icon } from '@viamrobotics/prime-ui'
	import { AudioInClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import CopyButton from '#lib/components/CopyButton.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import { BYTES_PER_KIBIBYTE, DEFAULT_CODEC } from './audio-input-defaults'
	import { type CaptureChunk, createAudioCapturer } from './create-audio-capturer.svelte.ts'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		AudioInClient,
		() => partID,
		() => resourceName
	)

	// The codecs do not change while the device runs, so they are read once.
	const propertiesQuery = createResourceQuery(client, 'getProperties', { refetchInterval: false })

	const capture = createAudioCapturer(client)

	const idPrefix = $props.id()
	const durationHintId = `${idPrefix}-duration`
	const timestampHintId = `${idPrefix}-timestamp`
	const chunksLabelId = `${idPrefix}-chunks`
	const fieldReasonId = `${idPrefix}-field-reason`

	let pickedCodec = $state('')
	let duration = $state<number | undefined>(3)
	let previousTimestamp = $state('')

	const codecs = $derived.by(() => {
		const supported = propertiesQuery.data?.supportedCodecs ?? []
		return supported.length > 0 ? supported : [DEFAULT_CODEC]
	})

	const codecItems = $derived(codecs.map((codec) => ({ value: codec, label: codec })))
	const selectedCodec = $derived(codecs.includes(pickedCodec) ? pickedCodec : codecs[0]!)

	function setCodec(next: string | undefined) {
		if (next !== undefined) pickedCodec = next
	}

	// Empty text starts from the beginning. Anything but whole digits is not a timestamp.
	const parsedTimestamp = $derived.by(() => {
		const text = previousTimestamp.trim()
		if (text === '') return 0n
		return /^\d+$/u.test(text) ? BigInt(text) : undefined
	})

	const validDuration = $derived(
		duration !== undefined && Number.isFinite(duration) && duration >= 0 ? duration : undefined
	)

	const isStreaming = $derived(capture.status === 'recording')
	const fieldHeldBackReason = $derived(isStreaming ? 'A capture is already running.' : undefined)

	const blockedReason = $derived.by(() => {
		if (client.current === undefined) return 'The audio input is not connected.'
		if (validDuration === undefined) return DURATION_HINT
		return parsedTimestamp === undefined ? TIMESTAMP_HINT : undefined
	})

	// The button stays focusable while held back, so a press then is dropped here.
	function startCapture() {
		if (isStreaming || blockedReason !== undefined) return
		if (parsedTimestamp === undefined || validDuration === undefined) return
		void capture.start(selectedCodec, validDuration, parsedTimestamp)
	}

	const fieldAriaDisabled = $derived(fieldHeldBackReason === undefined ? undefined : true)
	const fieldReasonDescription = $derived(
		fieldHeldBackReason === undefined ? undefined : fieldReasonId
	)

	const kilobytesText = $derived(
		capture.chunkCount > 0 ? (capture.totalBytes / BYTES_PER_KIBIBYTE).toFixed(1) : undefined
	)

	const info = $derived(capture.audioInfo)
	const lastChunk = $derived(capture.lastChunk)
	const endTimestampText = $derived(lastChunk && String(lastChunk.endTimeNs))
	function chunkText(chunk: CaptureChunk) {
		const times = `${chunk.startTimeNs} to ${chunk.endTimeNs} ns`
		const request = chunk.requestID === '' ? '' : `, request ${chunk.requestID}`
		return `Sequence ${chunk.sequence}: ${chunk.byteLength} B, ${times}${request}`
	}

	const hasReadouts = $derived(capture.status !== 'idle')

	const isFailureShown = $derived(!isStreaming && capture.status === 'error')
	const statusText = $derived.by(() => {
		if (isStreaming) return 'Capturing.'
		return isFailureShown ? 'Capture failed' : ''
	})
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="GetAudio"
	api={ResourceTriplets.AudioInput}
	queries={[propertiesQuery]}
	mutations={[capture]}
>
	<div class="field-grid w-full gap-y-1">
		<Select
			bind:value={() => selectedCodec, setCodec}
			label="Codec"
			items={codecItems}
			aria-disabled={fieldAriaDisabled}
			aria-describedby={fieldReasonDescription}
		/>
		<NumberField
			bind:value={duration}
			label="Duration"
			hint="0 streams until stopped"
			suffix="s"
			min={0}
			clearable
			readonly={isStreaming}
			state={validDuration === undefined ? 'error' : undefined}
			aria-disabled={fieldAriaDisabled}
			aria-describedby={validDuration === undefined ? durationHintId : fieldReasonDescription}
		/>
		{#if validDuration === undefined}
			<Hint
				id={durationHintId}
				state="error"
			>
				{DURATION_HINT}
			</Hint>
		{/if}
		<TextField
			bind:value={previousTimestamp}
			label="Previous timestamp"
			hint="In nanoseconds (ns). Empty starts from the beginning."
			placeholder="ns"
			readonly={isStreaming}
			state={parsedTimestamp === undefined ? 'error' : undefined}
			aria-disabled={fieldAriaDisabled}
			aria-describedby={parsedTimestamp === undefined ? timestampHintId : fieldReasonDescription}
		/>
		{#if parsedTimestamp === undefined}
			<Hint
				id={timestampHintId}
				state="error"
			>
				{TIMESTAMP_HINT}
			</Hint>
		{/if}
		{#if fieldHeldBackReason !== undefined}
			<span
				id={fieldReasonId}
				class="sr-only"
			>
				{fieldHeldBackReason}
			</span>
		{/if}
		<div class="flex justify-end">
			<!-- One button for both states, so keyboard focus stays on it when the capture starts or ends. -->
			<HeldBack reason={isStreaming ? undefined : blockedReason}>
				{#snippet children(heldBack)}
					<button
						class="button button-dark button-compact"
						type="button"
						{...heldBack}
						onclick={isStreaming ? capture.stop : startCapture}
					>
						<Icon icon={isStreaming ? mdiStopCircleOutline : mdiPlayCircleOutline} />
						{isStreaming ? 'Stop' : 'Start capture'}
					</button>
				{/snippet}
			</HeldBack>
		</div>
		<StatusLine
			text={statusText}
			isFailure={isFailureShown}
		/>
	</div>

	{#if hasReadouts}
		<div
			aria-label="Capture"
			class="field-grid gap-y-1"
			role="group"
		>
			<ReadoutRow
				label="Captured"
				value={kilobytesText}
				suffix="KB"
			/>
			<ReadoutRow
				label="Chunks"
				value={String(capture.chunkCount)}
			/>
			<ReadoutRow
				label="Codec"
				value={info?.codec}
			/>
			<ReadoutRow
				label="Sample rate"
				value={info && String(info.sampleRateHz)}
				suffix="Hz"
			/>
			<ReadoutRow
				label="Channels"
				value={info && String(info.numChannels)}
			/>
		</div>
		<div
			aria-label="Last chunk"
			class="field-grid gap-y-1"
			role="group"
		>
			<span class="text-xs font-semibold">Last chunk</span>
			<ReadoutRow
				label="Sequence"
				value={lastChunk && String(lastChunk.sequence)}
			/>
			<ReadoutRow
				label="Size"
				value={lastChunk && String(lastChunk.byteLength)}
				suffix="B"
			/>
			<ReadoutRow
				label="Request ID"
				value={lastChunk?.requestID || undefined}
			/>
			<ReadoutRow
				label="Start timestamp"
				value={lastChunk && String(lastChunk.startTimeNs)}
				suffix="ns"
			/>
			<ReadoutRow
				label="End timestamp"
				value={endTimestampText}
				suffix="ns"
			>
				{#if endTimestampText !== undefined}
					<CopyButton
						data={endTimestampText}
						ariaLabel="Copy end timestamp"
					/>
				{/if}
			</ReadoutRow>
		</div>
		{#if capture.chunks.length > 0}
			<div class="flex flex-col gap-1">
				<span
					id={chunksLabelId}
					class="text-xs font-semibold"
				>
					Returned chunks
				</span>
				<!-- A long capture returns many chunks, so the list scrolls. Focus lets a keyboard reach it. -->
				<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
				<ol
					aria-labelledby={chunksLabelId}
					class="font-roboto-mono flex max-h-40 min-w-0 flex-col gap-1 overflow-y-auto text-xs"
					tabindex="0"
				>
					{#each capture.chunks as chunk (chunk)}
						<li class="min-w-0 break-words">
							{chunkText(chunk)}
						</li>
					{/each}
				</ol>
			</div>
		{/if}
	{/if}

	{#if capture.downloadUrl && !isStreaming}
		<div class="flex justify-end">
			<a
				class="button button-compact"
				href={capture.downloadUrl}
				download="audio-capture.{capture.codec ?? selectedCodec}"
				rel="external"
			>
				<Icon icon={mdiDownload} />
				Download
			</a>
		</div>
	{/if}
</ApiSection>
