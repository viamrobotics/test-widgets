<!--
@component
Sets the current position as the new zero position in one press, with `resetPosition`. It joins the reset conflict group, shared with `Encoder.ZeroPosition`, so while a reset is in flight the other member is disabled and a press is dropped, never queued. Its status line reports a failed reset, even one sent by another widget for the same encoder. It takes no config props.
-->
<script lang="ts">
	import { EncoderClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import { Section } from '#lib/components/Section/index.js'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { untrack } from 'svelte'

	import { RESET_IN_FLIGHT_REASON } from './encoder-busy-reason'
	import { useEncoderState } from './encoder-state.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		EncoderClient,
		() => partID,
		() => resourceName
	)

	const resetMutation = createResourceMutation(client, 'resetPosition')
	const encoderState = untrack(() => useEncoderState(partID, resourceName))
	const resetGuard = encoderState.reset

	const busyReason = $derived(resetGuard.isBusy ? RESET_IN_FLIGHT_REASON : undefined)
	const isFailureShown = $derived(!resetGuard.isBusy && encoderState.lastResetOutcome === 'failed')
	// Another widget for this encoder can send the reset, and it reads the same here.
	const statusText = $derived.by(() => {
		if (resetGuard.isBusy) return 'Setting zero'
		if (encoderState.lastResetOutcome === 'succeeded') return 'Zero set'
		return isFailureShown ? 'Set as zero failed' : ''
	})

	function reset() {
		void encoderState.runReset(() => resetMutation.mutateAsync([]))
	}
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="ResetPosition"
	api={ResourceTriplets.Encoder}
	mutations={[resetMutation]}
>
	<Section.Text>Set the current position as the new zero position</Section.Text>
	<div class="flex items-center gap-2">
		<HeldBack reason={busyReason}>
			{#snippet children(heldBack)}
				<button
					class="button button-dark button-compact"
					type="button"
					{...heldBack}
					onclick={reset}
				>
					{#if resetGuard.isBusy}
						<span
							class="progress-dots"
							aria-hidden="true"
						></span>
					{/if}
					Set as zero
				</button>
			{/snippet}
		</HeldBack>
		<div class="min-w-0 flex-1">
			<StatusLine
				text={statusText}
				isFailure={isFailureShown}
				isSpokenOnly={!isFailureShown}
			/>
		</div>
	</div>
</ApiSection>
