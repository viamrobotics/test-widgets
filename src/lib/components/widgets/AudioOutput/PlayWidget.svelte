<!--
@component
Plays a chosen audio file through the speaker with `play`, with a codec, sample rate, and channel count that default to the device's own and stay editable. It takes no config props. It joins the playback group with `PlayStream`, `PlayFile`, and `HoldToTalk`, so two sounds never talk over each other. While another member is in flight it is disabled and a press is dropped, never queued.
-->
<script lang="ts">
	import { mdiPlayCircleOutline } from '@mdi/js'
	import { FileField, NumberField, Select } from '@viamrobotics/prime-controls'
	import { Hint, Icon } from '@viamrobotics/prime-ui'
	import { AudioOutClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { toError } from '#lib/to-error.js'
	import { untrack } from 'svelte'

	import { COUNT_HINT, DEFAULT_CHANNELS, DEFAULT_SAMPLE_RATE_HZ } from './audio-output-defaults.ts'
	import { useAudioOutputState } from './audio-output-state.ts'
	import { acceptForCodecs, codecFromFile, DEFAULT_CODEC } from './codec.ts'
	import { createAudioPlayer } from './create-audio-player.svelte.ts'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		AudioOutClient,
		() => partID,
		() => resourceName
	)

	// The properties only seed the defaults and do not change while the device runs.
	const propertiesQuery = createResourceQuery(client, 'getProperties', { refetchInterval: false })

	const player = createAudioPlayer(client)
	const { playback } = untrack(() => useAudioOutputState(partID, resourceName))

	// A file that cannot be read reaches the indicator with the player's own errors.
	const reader = {
		get error() {
			return readError
		},
	}

	const idPrefix = $props.id()
	const fileHintId = `${idPrefix}-file`
	const sampleRateHintId = `${idPrefix}-sample-rate`
	const numChannelsHintId = `${idPrefix}-channels`

	let readError = $state<Error | null>(null)
	let files = $state.raw<File[]>([])
	let pickedCodec = $state('')
	// `null` is untouched, so the field shows the default. `undefined` is a cleared field.
	let sampleRateHz = $state<number | null | undefined>(null)
	let numChannels = $state<number | null | undefined>(null)

	// A lone `-` or `1e` reads as empty mid-entry. Execute stays held back, and the field says why once it is left.
	let hasLeftSampleRate = $state(false)
	let hasLeftNumChannels = $state(false)

	const file = $derived(files[0])
	const fileCodec = $derived(file === undefined ? undefined : codecFromFile(file))
	const isFileInvalid = $derived(file !== undefined && fileCodec === undefined)

	const offeredCodecs = $derived.by(() => {
		const supported = propertiesQuery.data?.supportedCodecs ?? []
		return supported.length > 0 ? supported : [DEFAULT_CODEC]
	})

	const selectedCodec = $derived(pickedCodec === '' ? offeredCodecs[0]! : pickedCodec)
	const codecItems = $derived.by(() => {
		const codecs = offeredCodecs.includes(selectedCodec)
			? offeredCodecs
			: [...offeredCodecs, selectedCodec]

		return codecs.map((codec) => ({ value: codec, label: codec }))
	})

	const accept = $derived(acceptForCodecs(offeredCodecs))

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

	const isSampleRateErrorShown = $derived(hasLeftSampleRate && !isSampleRateValid)
	const isNumChannelsErrorShown = $derived(hasLeftNumChannels && !isNumChannelsValid)

	// Picking a file sets the codec it holds, which stays editable afterwards.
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

	const isPlaying = $derived(player.status === 'playing')
	const blockedReason = $derived.by(() => {
		if (client.current === undefined) return 'The audio output is not connected.'
		if (playback.isBusy) return 'Wait for the audio in flight to finish.'
		if (file === undefined) return 'Choose an audio file first.'
		if (isFileInvalid) return 'Choose a file in a supported audio format.'
		if (!isSampleRateValid) return 'Enter the sample rate as a whole number of at least 1.'
		return isNumChannelsValid ? undefined : 'Enter the channels as a whole number of at least 1.'
	})

	const isFailureShown = $derived(!isPlaying && (player.status === 'error' || readError !== null))
	const statusText = $derived.by(() => {
		if (isPlaying) return 'Playing.'
		return isFailureShown ? 'Play failed' : ''
	})

	// The button stays focusable while held back, so a press then is dropped here.
	async function play() {
		if (file === undefined || blockedReason !== undefined) return
		if (!isCount(selectedSampleRateHz) || !isCount(selectedNumChannels)) return
		readError = null
		let audioData: Uint8Array
		try {
			audioData = new Uint8Array(await file.arrayBuffer())
		} catch (error) {
			readError = toError(error)
			return
		}

		const codec = selectedCodec
		const sampleRate = selectedSampleRateHz
		const channels = selectedNumChannels
		await playback.run(() => player.play(audioData, codec, sampleRate, channels))
	}
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="Play"
	api={ResourceTriplets.AudioOutput}
	queries={[propertiesQuery]}
	mutations={[player, reader]}
>
	<div class="field-grid w-full gap-y-2">
		<FileField
			bind:value={() => files, setFiles}
			label="Audio file"
			clearLabel="Clear audio file"
			{accept}
			state={isFileInvalid ? 'error' : undefined}
			aria-describedby={isFileInvalid ? fileHintId : undefined}
		/>
		{#if isFileInvalid}
			<Hint
				id={fileHintId}
				state="error"
			>
				Unsupported audio format
			</Hint>
		{/if}
		<Select
			bind:value={() => selectedCodec, setCodec}
			label="Codec"
			items={codecItems}
		/>
		<NumberField
			bind:value={() => selectedSampleRateHz, setSampleRate}
			label="Sample rate"
			suffix="Hz"
			min={1}
			state={isSampleRateErrorShown ? 'error' : undefined}
			clearable
			aria-describedby={isSampleRateErrorShown ? sampleRateHintId : undefined}
			onfocus={() => (hasLeftSampleRate = false)}
			onblur={() => (hasLeftSampleRate = true)}
		/>
		{#if isSampleRateErrorShown}
			<Hint
				id={sampleRateHintId}
				state="error"
			>
				{COUNT_HINT}
			</Hint>
		{/if}
		<NumberField
			bind:value={() => selectedNumChannels, setNumChannels}
			label="Channels"
			min={1}
			state={isNumChannelsErrorShown ? 'error' : undefined}
			clearable
			aria-describedby={isNumChannelsErrorShown ? numChannelsHintId : undefined}
			onfocus={() => (hasLeftNumChannels = false)}
			onblur={() => (hasLeftNumChannels = true)}
		/>
		{#if isNumChannelsErrorShown}
			<Hint
				id={numChannelsHintId}
				state="error"
			>
				{COUNT_HINT}
			</Hint>
		{/if}
		<div class="flex">
			<HeldBack reason={blockedReason}>
				{#snippet children(heldBack)}
					<button
						class="button button-dark button-compact"
						type="button"
						{...heldBack}
						onclick={play}
					>
						{#if isPlaying}
							<span
								class="progress-dots"
								aria-hidden="true"
							></span>
						{:else}
							<Icon
								icon={mdiPlayCircleOutline}
								size="sm"
							/>
						{/if}
						Play
					</button>
				{/snippet}
			</HeldBack>
		</div>
		<StatusLine
			text={statusText}
			isFailure={isFailureShown}
		/>
	</div>
</ApiSection>
