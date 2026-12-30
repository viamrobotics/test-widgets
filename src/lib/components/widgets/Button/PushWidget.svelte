<!--
@component
Pushes the button, using `push`. It shares no state with another widget and joins no conflict group. It ignores a press while its own push is in flight, and the press is dropped, never queued. Its status line reports whether the push succeeded or failed.
-->
<script
	module
	lang="ts"
>
	const BUSY_REASON = 'Wait for the push in flight to finish.'
</script>

<script lang="ts">
	import { ButtonClient } from '@viamrobotics/sdk'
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
		ButtonClient,
		() => partID,
		() => resourceName
	)

	const pushMutation = createResourceMutation(client, 'push')

	// One guard per widget. Its promise settles with the call itself, so a change of resource mid-call cannot leave Push held back.
	const guard = createInFlightGuard()

	// A button has no reading to check a push against, so a push that succeeded says so.
	const STATUS_TEXT = {
		idle: '',
		pushing: 'Pushing',
		succeeded: 'Pushed',
		failed: 'Push failed',
	}

	let phase = $state<keyof typeof STATUS_TEXT>('idle')
	const statusText = $derived(STATUS_TEXT[phase])

	const busyReason = $derived(guard.isBusy ? BUSY_REASON : undefined)

	async function push() {
		const outcome = await guard.run(() => {
			phase = 'pushing'
			return pushMutation.mutateAsync([])
		})

		if (outcome === undefined) return
		phase = outcome
	}
</script>

<ApiSection
	class="grow-0 flex-col gap-2"
	method="Push"
	api={ResourceTriplets.Button}
	mutations={[pushMutation]}
>
	<div class="flex items-center gap-2">
		<HeldBack reason={busyReason}>
			{#snippet children(heldBack)}
				<button
					class="button button-dark button-compact"
					type="button"
					{...heldBack}
					onclick={push}
				>
					{#if guard.isBusy}
						<span
							class="progress-dots"
							aria-hidden="true"
						></span>
					{/if}
					Push
				</button>
			{/snippet}
		</HeldBack>
		<div class="min-w-0 flex-1">
			<StatusLine
				text={statusText}
				isFailure={phase === 'failed'}
				isSpokenOnly={phase === 'pushing'}
			/>
		</div>
	</div>
</ApiSection>
