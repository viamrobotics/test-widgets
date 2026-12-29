<!--
@component
Streams a chosen file or the microphone to the speaker with `playStream`, with a codec, sample rate, and channel count that default to the device's own. It takes no config props. It joins the playback group with `Play`, `PlayFile`, and `HoldToTalk`, so two sounds never talk over each other. While another member is in flight Start is disabled and a press is dropped, never queued, but its Stop button stays enabled while it streams. The microphone source needs microphone permission, and it sends mono `pcm16`. The call needs a transport that carries request streams, such as WebRTC.
-->
<script
	module
	lang="ts"
>
	import { COUNT_HINT, DEFAULT_CHANNELS, DEFAULT_SAMPLE_RATE_HZ } from './audio-output-defaults.ts'
	import { DEFAULT_CODEC } from './codec.ts'

	const BYTES_PER_KILOBYTE = 1000

	const MICROPHONE = 'microphone'
	const FILE = 'file'
	const SOURCE_ITEMS = [
		{ value: MICROPHONE, label: 'Microphone' },
		{ value: FILE, label: 'File' },
	]

	const MESSAGE_CHOOSE_FILE = 'Choose an audio file to stream'
	const MESSAGE_UNSUPPORTED_FILE = 'Unsupported audio format'
	const MESSAGE_MICROPHONE_FORMAT = `The microphone streams ${DEFAULT_CODEC} with ${DEFAULT_CHANNELS} channel`
	const MESSAGE_COUNT = 'Sample rate and channels must be whole numbers of at least 1'
</script>

<script lang="ts">
	import { mdiPlayCircleOutline } from '@mdi/js'
	import { FileField, NumberField, Select, ToggleButtons } from '@viamrobotics/prime-controls'
	import { Icon } from '@viamrobotics/prime-ui'
	import { AudioOutClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import FieldMessage from '#lib/components/FieldMessage.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { toError } from '#lib/to-error.js'
	import { untrack } from 'svelte'

	import { useAudioOutputState } from './audio-output-state.ts'
	import { acceptForCodecs, codecFromFile } from './codec.ts'
	import { createAudioStream } from './create-audio-stream.svelte.ts'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	let latestStartRequest = 0

	const client = createResourceClient(
		AudioOutClient,
		() => partID,
		() => resourceName
	)

	// The properties only seed the defaults and do not change while the device runs.
	const propertiesQuery = createResourceQuery(client, 'getProperties', { refetchInterval: false })

	const stream = createAudioStream(client)
	const { playback } = untrack(() => useAudioOutputState(partID, resourceName))

	const fileReadFailure = {
		get error() {
			return readError
		},
	}

	let readError = $state<Error | null>(null)
	let source = $state(MICROPHONE)
	let files = $state.raw<File[]>([])
	let pickedCodec = $state('')
	// `null` is untouched, so the field shows the default. `undefined` is a cleared field.
	let sampleRateHz = $state<number | null | undefined>(null)
	let numChannels = $state<number | null | undefined>(null)

	const isFileSource = $derived(source === FILE)
	const file = $derived(files[0])
	const fileCodec = $derived(file === undefined ? undefined : codecFromFile(file))
	const isFileInvalid = $derived(isFileSource && file !== undefined && fileCodec === undefined)

	const offeredCodecs = $derived.by(() => {
		const supported = propertiesQuery.data?.supportedCodecs ?? []
		return supported.length > 0 ? supported : [DEFAULT_CODEC]
	})

	const selectedCodec = $derived(
		pickedCodec === '' ? (offeredCodecs[0] ?? DEFAULT_CODEC) : pickedCodec
	)

	const codecItems = $derived.by(() => {
		const codecs = offeredCodecs.includes(selectedCodec)
			? offeredCodecs
			: [...offeredCodecs, selectedCodec]

		return codecs.map((codec) => ({ value: codec, label: codec }))
	})

	const acceptedFileTypes = $derived(acceptForCodecs(offeredCodecs))

	// A device reports 0 for a value it does not know, which is no valid rate or count.
	function positiveOr(value: number | undefined, fallback: number) {
		return value !== undefined && value > 0 ? value : fallback
	}

	const selectedSampleRateHz = $derived(
		sampleRateHz === null
			? positiveOr(propertiesQuery.data?.sampleRateHz, DEFAULT_SAMPLE_RATE_HZ)
			: sampleRateHz
	)

	const selectedNumChannels = $derived(
		numChannels === null
			? positiveOr(propertiesQuery.data?.numChannels, DEFAULT_CHANNELS)
			: numChannels
	)

	function isCount(value: number | undefined): value is number {
		return value !== undefined && Number.isInteger(value) && value >= 1
	}

	const isSampleRateValid = $derived(isCount(selectedSampleRateHz))
	const isNumChannelsValid = $derived(isCount(selectedNumChannels))
	const isMicrophoneFormatInvalid = $derived(
		!isFileSource && (selectedCodec !== DEFAULT_CODEC || selectedNumChannels !== DEFAULT_CHANNELS)
	)

	const invalidMessage = $derived.by(() => {
		if (isFileSource && file === undefined) return MESSAGE_CHOOSE_FILE
		if (isFileInvalid) return MESSAGE_UNSUPPORTED_FILE
		if (!isSampleRateValid || !isNumChannelsValid) return MESSAGE_COUNT
		if (isMicrophoneFormatInvalid) return MESSAGE_MICROPHONE_FORMAT
		return undefined
	})

	function setSource(next: string) {
		source = next
	}

	function setFiles(next: File[] | undefined) {
		files = next ?? []
		const picked = files[0]
		const codec = picked === undefined ? undefined : codecFromFile(picked)
		if (codec !== undefined) pickedCodec = codec
	}

	function setCodec(next: string | undefined) {
		if (next !== undefined) pickedCodec = next
	}

	function setSampleRate(next: number | undefined) {
		sampleRateHz = next
	}

	function setNumChannels(next: number | undefined) {
		numChannels = next
	}

	const isStreaming = $derived(stream.status === 'streaming')
	const isStreamShown = $derived(stream.status !== 'idle')
	const startBlockedReason = $derived.by(() => {
		if (client.current === undefined) return 'The audio output is not connected.'
		if (isStreaming) return 'Press Stop to end the stream in flight first.'
		if (playback.isBusy) return 'Wait for the audio in flight to finish.'
		return invalidMessage
	})

	const stopBlockedReason = $derived(isStreaming ? undefined : 'No stream is running.')

	const isFailureShown = $derived(!isStreaming && (stream.status === 'error' || readError !== null))
	const statusText = $derived.by(() => {
		if (isStreaming) return 'Streaming.'
		return isFailureShown ? 'Stream failed' : ''
	})

	// Both buttons stay focusable while held back, so a press then is dropped in the handler.
	function stopStream() {
		if (stopBlockedReason === undefined) stream.stop()
	}

	const sentKilobytes = $derived(Math.round(stream.sentBytes / BYTES_PER_KILOBYTE))

	function buildFormat() {
		if (!isCount(selectedSampleRateHz) || !isCount(selectedNumChannels)) return undefined
		return {
			codec: selectedCodec,
			sampleRateHz: selectedSampleRateHz,
			numChannels: selectedNumChannels,
		}
	}

	async function readFileBytes(chosen: File) {
		try {
			return new Uint8Array(await chosen.arrayBuffer())
		} catch (error) {
			readError = toError(error)
			return undefined
		}
	}

	$effect(() => () => {
		latestStartRequest += 1
	})

	async function startStream() {
		const format = buildFormat()
		if (startBlockedReason !== undefined || format === undefined) return
		readError = null
		if (!isFileSource) {
			void playback.run(() => stream.start(format, { kind: 'microphone' }))
			return
		}

		if (file === undefined) return
		latestStartRequest += 1
		const thisStartRequest = latestStartRequest
		const audioData = await readFileBytes(file)
		if (thisStartRequest !== latestStartRequest) return
		if (audioData !== undefined) {
			void playback.run(() => stream.start(format, { kind: 'file', audioData }))
		}
	}
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="PlayStream"
	api={ResourceTriplets.AudioOutput}
	queries={[propertiesQuery]}
	mutations={[stream, fileReadFailure]}
>
	<div class="field-grid w-full gap-y-2">
		<ToggleButtons
			bind:value={() => source, setSource}
			label="Source"
			items={SOURCE_ITEMS}
		/>
		{#if isFileSource}
			<FieldMessage
				message={isFileInvalid ? MESSAGE_UNSUPPORTED_FILE : undefined}
				state={isFileInvalid ? 'error' : undefined}
			>
				{#snippet children(field)}
					<FileField
						bind:value={() => files, setFiles}
						label="Audio file"
						clearLabel="Clear audio file"
						accept={acceptedFileTypes}
						state={isFileInvalid ? 'error' : undefined}
						{...field}
					/>
				{/snippet}
			</FieldMessage>
		{/if}
		<Select
			bind:value={() => selectedCodec, setCodec}
			label="Codec"
			items={codecItems}
		/>
		<FieldMessage
			message={isSampleRateValid ? undefined : COUNT_HINT}
			state={isSampleRateValid ? undefined : 'error'}
		>
			{#snippet children(field)}
				<NumberField
					bind:value={() => selectedSampleRateHz, setSampleRate}
					label="Sample rate"
					suffix="Hz"
					min={1}
					state={isSampleRateValid ? undefined : 'error'}
					clearable
					{...field}
				/>
			{/snippet}
		</FieldMessage>
		<FieldMessage
			message={isNumChannelsValid ? undefined : COUNT_HINT}
			state={isNumChannelsValid ? undefined : 'error'}
		>
			{#snippet children(field)}
				<NumberField
					bind:value={() => selectedNumChannels, setNumChannels}
					label="Channels"
					min={1}
					state={isNumChannelsValid ? undefined : 'error'}
					clearable
					{...field}
				/>
			{/snippet}
		</FieldMessage>
		<div class="flex items-center gap-2">
			<div class="min-w-0 flex-1">
				<StatusLine
					text={statusText}
					isFailure={isFailureShown}
				/>
			</div>
			<HeldBack reason={startBlockedReason}>
				{#snippet children(heldBack)}
					<button
						class="button button-dark button-compact"
						type="button"
						{...heldBack}
						onclick={startStream}
					>
						{#if isStreaming}
							<span
								class="progress-dots"
								aria-hidden="true"
							></span>
						{:else}
							<Icon icon={mdiPlayCircleOutline} />
						{/if}
						Start stream
					</button>
				{/snippet}
			</HeldBack>
			<HeldBack reason={stopBlockedReason}>
				{#snippet children(heldBack)}
					<button
						class="button button-danger button-outline button-compact"
						type="button"
						{...heldBack}
						onclick={stopStream}
					>
						Stop
					</button>
				{/snippet}
			</HeldBack>
		</div>
		{#if isStreamShown}
			<div class="field-grid gap-y-1">
				<ReadoutRow
					label="Sent"
					value={String(sentKilobytes)}
					suffix="KB"
				/>
				<ReadoutRow
					label="Elapsed"
					value={String(stream.elapsedSeconds)}
					suffix="s"
				/>
			</div>
		{/if}
	</div>
</ApiSection>
