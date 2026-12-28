<!--
@component
Plays the microphone through the browser while it runs, using `getAudio`, and draws a level meter for each channel. Its Record button records that playback for download. It takes no config props and picks its codec from the ones `getProperties` reports that the browser can play. It is a read, so it joins no conflict group. It needs a codec the browser can decode, and the browser must allow audio playback, which it grants after a press.
-->
<script
	module
	lang="ts"
>
	const LISTENING_REASON = 'Stop listening to change the codec.'
</script>

<script lang="ts">
	import { mdiBroadcast, mdiDownload, mdiRadioboxMarked } from '@mdi/js'
	import { Select } from '@viamrobotics/prime-controls'
	import { Icon, Progress } from '@viamrobotics/prime-ui'
	import { AudioInClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ConnectionStatus from '#lib/components/ConnectionStatus.svelte'
	import ControlSection from '#lib/components/ControlSection.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import { PERCENT } from '#lib/components/percent.js'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { useSectionErrors } from '#lib/components/Section/index.js'
	import StatusLine from '#lib/components/StatusLine.svelte'

	import { BYTES_PER_KIBIBYTE, DEFAULT_CODEC } from './audio-input-defaults'
	import { createAudioListener } from './create-audio-listener.svelte'
	import { playableCodecSet } from './pcm-decode'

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

	// The codecs and channel count do not change while the device runs, so they are read once.
	const propertiesQuery = createResourceQuery(client, 'getProperties', { refetchInterval: false })

	const listener = createAudioListener(client)

	const id = $props.id()
	const codecLabelId = `${id}-codec`
	const codecReasonId = `${id}-codec-reason`
	const levelLabelId = `${id}-level`
	const recordingLabelId = `${id}-recording`

	const sectionErrors = useSectionErrors(() => ({
		queries: [propertiesQuery],
		mutations: [listener],
	}))

	let pickedCodec = $state('')

	const codecs = $derived.by(() => {
		const supported = propertiesQuery.data?.supportedCodecs ?? []
		return supported.length > 0 ? supported : [DEFAULT_CODEC]
	})

	const playableCodecs = $derived([
		...codecs.filter((codec) => codec === DEFAULT_CODEC),
		...codecs.filter((codec) => codec !== DEFAULT_CODEC && playableCodecSet.has(codec)),
	])

	const unplayableCodecs = $derived(codecs.filter((codec) => !playableCodecSet.has(codec)))
	const codecItems = $derived([
		...playableCodecs.map((codec) => ({ value: codec, label: codec })),
		...unplayableCodecs.map((codec) => ({ value: codec, label: codec, disabled: true })),
	])

	const selectedCodec = $derived(
		playableCodecs.includes(pickedCodec) ? pickedCodec : playableCodecs[0]
	)

	function setCodec(next: string | undefined) {
		if (next !== undefined) pickedCodec = next
	}

	const listenBlockedReason = $derived.by(() => {
		if (client.current === undefined) return 'The audio input is not connected.'
		return selectedCodec === undefined
			? 'The device lists no codec this browser can play.'
			: undefined
	})

	const recordBlockedReason = $derived(
		listener.hasHeardChunk ? undefined : 'Press Listen and wait for audio first.'
	)

	const downloadBlockedReason = $derived.by(() => {
		if (listener.isRecording) return 'Press Record again to finish the recording first.'
		return listener.download === undefined ? 'Record some audio first.' : undefined
	})

	// Each button stays focusable while held back, so a press then is dropped in its handler.
	function toggleListen() {
		if (listener.isListening) {
			listener.stop()
			return
		}

		if (listenBlockedReason !== undefined || selectedCodec === undefined) return
		void listener.listen(selectedCodec)
	}

	function toggleRecord() {
		if (recordBlockedReason !== undefined) return
		if (listener.isRecording) {
			listener.stopRecording()
			return
		}

		listener.startRecording()
	}

	const statusText = $derived.by(() => {
		if (listener.error) return 'Listen failed'
		return listener.isListening ? 'Listening.' : ''
	})

	function saveRecording() {
		const recording = listener.download
		if (downloadBlockedReason !== undefined || recording === undefined) return
		const link = document.createElement('a')
		link.href = recording.url
		link.download = recording.fileName
		link.click()
	}

	const channelCount = $derived(propertiesQuery.data?.numChannels ?? 0)
	const meterLevels = $derived(
		listener.levels.length > 0 ? listener.levels : Array.from({ length: channelCount }, () => 0)
	)

	const hasRecording = $derived(listener.isRecording || listener.download !== undefined)
	const recordedText = $derived((listener.recordedBytes / BYTES_PER_KIBIBYTE).toFixed(1))
	const elapsedText = $derived(listener.elapsedSeconds.toFixed(1))
</script>

<ConnectionStatus {partID}>
	{#snippet connected()}
		<div class="@container">
			<ControlSection
				title="Listen"
				class="min-w-0 flex-col gap-2"
				{sectionErrors}
			>
				<div class="grid grid-cols-1 gap-2 @2xl:grid-cols-2 @2xl:gap-x-4">
					<div class="flex min-w-0 flex-col gap-2 @2xl:col-start-1">
						<div class="flex min-w-0 items-center gap-2">
							<span
								id={codecLabelId}
								class="control-label flex min-h-6 shrink-0 items-center"
							>
								Codec
							</span>
							<div class="min-w-0 flex-1">
								<Select
									bind:value={() => selectedCodec, setCodec}
									items={codecItems}
								>
									<Select.Trigger
										aria-labelledby={codecLabelId}
										aria-disabled={listener.isListening ? true : undefined}
										aria-describedby={listener.isListening ? codecReasonId : undefined}
									>
										<Select.Value />
									</Select.Trigger>
									<Select.Content>
										<Select.Viewport>
											<Select.Group>
												<Select.GroupHeading>Plays in this browser</Select.GroupHeading>
												{#each playableCodecs as codec (codec)}
													<Select.Item
														label={codec}
														value={codec}
													/>
												{/each}
											</Select.Group>
											{#if unplayableCodecs.length > 0}
												<Select.Group>
													<Select.GroupHeading>Cannot play here</Select.GroupHeading>
													{#each unplayableCodecs as codec (codec)}
														<Select.Item
															label={codec}
															value={codec}
															disabled
														/>
													{/each}
												</Select.Group>
											{/if}
										</Select.Viewport>
									</Select.Content>
								</Select>
								{#if listener.isListening}
									<span
										id={codecReasonId}
										class="sr-only"
									>
										{LISTENING_REASON}
									</span>
								{/if}
							</div>
						</div>

						<div class="flex flex-wrap items-center gap-2">
							<HeldBack reason={listener.isListening ? undefined : listenBlockedReason}>
								{#snippet children(heldBack)}
									<button
										class={['button button-compact', listener.isListening && 'button-dark']}
										type="button"
										aria-pressed={listener.isListening}
										{...heldBack}
										onclick={toggleListen}
									>
										<Icon icon={mdiBroadcast} />
										Listen
									</button>
								{/snippet}
							</HeldBack>
							<HeldBack reason={recordBlockedReason}>
								{#snippet children(heldBack)}
									<button
										class={['button button-compact', listener.isRecording && 'button-dark']}
										type="button"
										aria-pressed={listener.isRecording}
										{...heldBack}
										onclick={toggleRecord}
									>
										<Icon icon={mdiRadioboxMarked} />
										Record
									</button>
								{/snippet}
							</HeldBack>
							<HeldBack reason={downloadBlockedReason}>
								{#snippet children(heldBack)}
									<button
										class="button button-compact"
										type="button"
										{...heldBack}
										onclick={saveRecording}
									>
										<Icon icon={mdiDownload} />
										Download
									</button>
								{/snippet}
							</HeldBack>
						</div>
						<StatusLine
							text={statusText}
							isFailure={Boolean(listener.error)}
						/>
					</div>

					{#if meterLevels.length > 0}
						<div
							aria-labelledby={levelLabelId}
							class="flex min-w-0 flex-col gap-1 @2xl:col-start-2 @2xl:row-span-2 @2xl:row-start-1"
							role="group"
						>
							<span
								id={levelLabelId}
								class="text-xs font-semibold"
							>
								Level
							</span>
							{#each meterLevels as level, index (index)}
								{@const channelLabel = `Channel ${(index + 1).toString()}`}
								<div class="flex min-w-0 items-center gap-2">
									<span class="text-subtle-1 w-18 shrink-0 truncate text-xs">{channelLabel}</span>
									<Progress
										label="{channelLabel} level"
										class="min-w-0 flex-1"
										value={level * PERCENT}
									/>
								</div>
							{/each}
						</div>
					{/if}

					{#if hasRecording}
						<div
							aria-labelledby={recordingLabelId}
							class="field-grid min-w-0 gap-y-1 @2xl:col-start-1"
							role="group"
						>
							<span
								id={recordingLabelId}
								class="text-xs font-semibold"
							>
								Recording
							</span>
							<ReadoutRow
								label="Recorded"
								value={recordedText}
								suffix="KB"
							/>
							<ReadoutRow
								label="Elapsed"
								value={elapsedText}
								suffix="s"
							/>
						</div>
					{/if}
				</div>
			</ControlSection>
		</div>
	{/snippet}
</ConnectionStatus>
