<!--
@component
Resets the state machine to its initial state and starts a new job, using `reset`. It ignores a press while its own reset is in flight, and the press is dropped, never queued. It joins no conflict group. Its status line reports a failed reset. It takes no config props.
-->
<script
	module
	lang="ts"
>
	const BUSY_REASON = 'Wait for the reset in flight to finish.'
</script>

<script lang="ts">
	import { StateMachineClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import { createInFlightGuard } from '#lib/components/in-flight-guard.svelte.js'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		StateMachineClient,
		() => partID,
		() => resourceName
	)

	const resetMutation = createResourceMutation(client, 'reset')

	const guard = createInFlightGuard()

	let status = $state({ text: '', isFailure: false })

	const busyReason = $derived(guard.isBusy ? BUSY_REASON : undefined)

	async function reset() {
		const outcome = await guard.run(() => {
			status = { text: 'Resetting', isFailure: false }
			return resetMutation.mutateAsync([])
		})

		if (outcome === undefined) return
		status = {
			text: outcome === 'succeeded' ? 'Reset' : 'Reset failed',
			isFailure: outcome !== 'succeeded',
		}
	}
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="Reset"
	api={ResourceTriplets.StateMachine}
	mutations={[resetMutation]}
>
	<div class="flex items-center gap-2">
		<HeldBack reason={busyReason}>
			{#snippet children(heldBack)}
				<button
					class="button button-dark button-compact"
					type="button"
					{...heldBack}
					onclick={reset}
				>
					{#if guard.isBusy}
						<span
							class="progress-dots"
							aria-hidden="true"
						></span>
					{/if}
					Reset
				</button>
			{/snippet}
		</HeldBack>
		<div class="min-w-0 flex-1">
			<StatusLine
				text={status.text}
				isFailure={status.isFailure}
				isSpokenOnly={!status.isFailure}
			/>
		</div>
	</div>
</ApiSection>
