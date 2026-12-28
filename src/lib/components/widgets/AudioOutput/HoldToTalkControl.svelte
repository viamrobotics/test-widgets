<!--
@component
Sends the microphone to the speaker for as long as its button is held, streaming it through `playStream` as mono `pcm16`. On a transport that cannot carry a request stream, it records while held and sends the clip with `play` once the button is released. It joins the playback group with `Play`, `PlayStream`, and `PlayFile`, so two sounds never talk over each other. While another member is in flight it is disabled and a press is dropped, never queued. Its own press keeps the button enabled until its call settles, so a release always sends. It takes no config props. It needs microphone permission, which the browser asks for on the first press.
-->
<script
	module
	lang="ts"
>
	const PRIMARY_POINTER_BUTTON = 0
</script>

<script lang="ts">
	import { AudioOutClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ConnectionStatus from '#lib/components/ConnectionStatus.svelte'
	import ControlSection from '#lib/components/ControlSection.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import { useSectionErrors } from '#lib/components/Section/index.js'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { untrack } from 'svelte'

	import { DEFAULT_SAMPLE_RATE_HZ } from './audio-output-defaults.ts'
	import { useAudioOutputState } from './audio-output-state.ts'
	import { createHoldToTalk } from './create-hold-to-talk.svelte.ts'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const talkKeys = new Set([' ', 'Enter'])

	const client = createResourceClient(
		AudioOutClient,
		() => partID,
		() => resourceName
	)

	// The properties only set the sample rate and do not change while the device runs.
	const propertiesQuery = createResourceQuery(client, 'getProperties', { refetchInterval: false })

	const { playback } = untrack(() => useAudioOutputState(partID, resourceName))
	const talk = createHoldToTalk(client, playback)

	const sectionErrors = useSectionErrors(() => ({
		queries: [propertiesQuery],
		mutations: talk.errorSources,
	}))

	// A device reports 0 for a value it does not know, which is no valid rate.
	const sampleRateHz = $derived.by(() => {
		const reported = propertiesQuery.data?.sampleRateHz
		return reported !== undefined && reported > 0 ? reported : DEFAULT_SAMPLE_RATE_HZ
	})

	const isConnected = $derived(client.current !== undefined)
	// Its own press keeps the button enabled while it holds the group, so a release still lands.
	const isBlockedByPlayback = $derived(playback.isBusy && !talk.ownsPlayback)
	const blockedReason = $derived.by(() => {
		if (!isConnected) return 'The audio output is not connected.'
		return isBlockedByPlayback ? 'Wait for the audio in flight to finish.' : undefined
	})

	const hasFailed = $derived(talk.errorSources.some((source) => source.error !== null))
	const isFailureShown = $derived(!talk.isHeld && !talk.isSending && hasFailed)
	const statusText = $derived.by(() => {
		if (talk.isHeld) return 'Talking.'
		if (talk.isSending) return 'Sending.'
		return isFailureShown ? 'Hold to talk failed' : ''
	})

	// The button stays focusable while held back, so a press then is dropped here.
	function startTalking() {
		if (blockedReason !== undefined) return
		talk.press(sampleRateHz)
	}

	function onTalkPointerDown(event: PointerEvent) {
		if (event.button !== PRIMARY_POINTER_BUTTON) return
		startTalking()
	}

	function onTalkKeyDown(event: KeyboardEvent) {
		if (!talkKeys.has(event.key)) return
		// The press is the key going down, so the key's own click and page scroll are dropped.
		event.preventDefault()
		if (event.repeat) return
		startTalking()
	}

	function onWindowKeyUp(event: KeyboardEvent) {
		if (talkKeys.has(event.key)) talk.release()
	}
</script>

<!-- A pointer or key let go outside the button still releases. -->
<svelte:window
	onpointerup={talk.release}
	onpointercancel={talk.release}
	onkeyup={onWindowKeyUp}
	onblur={talk.release}
/>

<svelte:document
	onvisibilitychange={() => {
		if (document.visibilityState === 'hidden') talk.release()
	}}
/>

<ConnectionStatus {partID}>
	{#snippet connected()}
		<ControlSection
			title="Hold to talk"
			class="min-w-0 flex-col gap-2"
			{sectionErrors}
		>
			<HeldBack reason={blockedReason}>
				{#snippet children(heldBack)}
					<button
						class={[
							'button button-compact w-full touch-none select-none',
							talk.isHeld && 'button-dark',
						]}
						type="button"
						aria-pressed={talk.isHeld}
						{...heldBack}
						onpointerdown={onTalkPointerDown}
						onkeydown={onTalkKeyDown}
					>
						{#if talk.isSending}
							<span
								class="progress-dots"
								aria-hidden="true"
							></span>
						{/if}
						Hold to talk
					</button>
				{/snippet}
			</HeldBack>
			<StatusLine
				text={statusText}
				isFailure={isFailureShown}
			/>
		</ControlSection>
	{/snippet}
</ConnectionStatus>
