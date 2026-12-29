<!--
@component
Plays a chosen audio file through the speaker with `play`, at the sample rate and channel count the device reports in `getProperties`, so the form has no format fields. It takes no config props and offers the file types of the codecs the device supports. It joins the playback group with `Play`, `PlayStream`, and `HoldToTalk`, so two sounds never talk over each other. While another member is in flight it is disabled and a press is dropped, never queued.
-->
<script lang="ts">
	import { mdiPlayCircleOutline } from '@mdi/js'
	import { FileField } from '@viamrobotics/prime-controls'
	import { Icon } from '@viamrobotics/prime-ui'
	import { AudioOutClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ConnectionStatus from '#lib/components/ConnectionStatus.svelte'
	import ControlSection from '#lib/components/ControlSection.svelte'
	import FieldMessage from '#lib/components/FieldMessage.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import { useSectionErrors } from '#lib/components/Section/index.js'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { toError } from '#lib/to-error.js'
	import { untrack } from 'svelte'

	import { DEFAULT_CHANNELS, DEFAULT_SAMPLE_RATE_HZ } from './audio-output-defaults.ts'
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

	// The properties only set the clip and file formats and do not change while the device runs.
	const propertiesQuery = createResourceQuery(client, 'getProperties', { refetchInterval: false })

	const filePlayer = createAudioPlayer(client)
	const { playback } = untrack(() => useAudioOutputState(partID, resourceName))

	// A file that cannot be read reaches the indicator with the player's own errors.
	const reader = {
		get error() {
			return readError
		},
	}

	const sectionErrors = useSectionErrors(() => ({
		queries: [propertiesQuery],
		mutations: [filePlayer, reader],
	}))

	let readError = $state<Error | null>(null)
	let files = $state.raw<File[]>([])

	// A device reports 0 for a value it does not know, which is no valid rate or count.
	function positiveOr(value: number | undefined, fallback: number) {
		return value !== undefined && value > 0 ? value : fallback
	}

	const sampleRateHz = $derived(
		positiveOr(propertiesQuery.data?.sampleRateHz, DEFAULT_SAMPLE_RATE_HZ)
	)

	const numChannels = $derived(positiveOr(propertiesQuery.data?.numChannels, DEFAULT_CHANNELS))

	const offeredCodecs = $derived.by(() => {
		const supported = propertiesQuery.data?.supportedCodecs ?? []
		return supported.length > 0 ? supported : [DEFAULT_CODEC]
	})

	const accept = $derived(acceptForCodecs(offeredCodecs))

	const file = $derived(files[0])
	const fileCodec = $derived(file === undefined ? undefined : codecFromFile(file))
	const isFileInvalid = $derived(file !== undefined && fileCodec === undefined)

	function setFiles(next: File[] | undefined) {
		files = next ?? []
	}

	const isFilePlaying = $derived(filePlayer.status === 'playing')
	const blockedReason = $derived.by(() => {
		if (client.current === undefined) return 'The audio output is not connected.'
		if (playback.isBusy) return 'Wait for the audio in flight to finish.'
		if (file === undefined) return 'Choose an audio file first.'
		return fileCodec === undefined ? 'Choose a file in a supported audio format.' : undefined
	})

	const isFailureShown = $derived(
		!isFilePlaying && (filePlayer.status === 'error' || readError !== null)
	)
	const statusText = $derived.by(() => {
		if (isFilePlaying) return 'Playing.'
		return isFailureShown ? 'Play failed' : ''
	})

	// The button stays focusable while held back, so a press then is dropped here.
	async function playFile() {
		if (file === undefined || fileCodec === undefined || blockedReason !== undefined) return
		readError = null
		let audioData: Uint8Array
		try {
			audioData = new Uint8Array(await file.arrayBuffer())
		} catch (error) {
			readError = toError(error)
			return
		}

		const codec = fileCodec
		const sampleRate = sampleRateHz
		const channels = numChannels
		await playback.run(() => filePlayer.play(audioData, codec, sampleRate, channels))
	}
</script>

<ConnectionStatus {partID}>
	{#snippet connected()}
		<ControlSection
			title="Play a file"
			class="min-w-0 flex-col gap-2"
			{sectionErrors}
		>
			<div class="flex min-w-0 flex-col gap-2">
				<FieldMessage
					message={isFileInvalid ? 'Unsupported audio format' : undefined}
					state={isFileInvalid ? 'error' : undefined}
				>
					{#snippet children(field)}
						<FileField
							bind:value={() => files, setFiles}
							label="Audio file"
							clearLabel="Clear audio file"
							{accept}
							state={isFileInvalid ? 'error' : undefined}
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
					<HeldBack reason={blockedReason}>
						{#snippet children(heldBack)}
							<button
								class="button button-dark button-compact"
								type="button"
								{...heldBack}
								onclick={playFile}
							>
								{#if isFilePlaying}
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
			</div>
		</ControlSection>
	{/snippet}
</ConnectionStatus>
