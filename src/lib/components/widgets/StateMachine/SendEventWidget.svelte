<!--
@component
Sends one of the machine's events, using `sendEvent`. The events come from `getDefinition`, one button each, and a press sends the event with no payload. It ignores a press while a send is in flight, and the press is dropped, never queued. The status line says whether the machine handled the event or ignored it, and names the state it moved to. It joins no conflict group. It takes no config props.
-->
<script
	module
	lang="ts"
>
	const BUSY_REASON = 'Wait for the event in flight to finish.'
</script>

<script lang="ts">
	import { StateMachineClient } from '@viamrobotics/sdk'
	import {
		createResourceClient,
		createResourceMutation,
		createResourceQuery,
	} from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import { createInFlightGuard } from '#lib/components/in-flight-guard.svelte.js'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import { formatStatePath } from './format-state-path'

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

	// The definition is fixed for the life of the service, so it is read once.
	const definitionQuery = createResourceQuery(client, 'getDefinition', () => ({
		refetchInterval: false,
	}))

	const sendMutation = createResourceMutation(client, 'sendEvent')

	const guard = createInFlightGuard()

	let status = $state({ text: '', isFailure: false })

	const events = $derived(definitionQuery.data?.events ?? [])
	const busyReason = $derived(guard.isBusy ? BUSY_REASON : undefined)

	async function send(event: string) {
		const outcome = await guard.run(async () => {
			status = { text: `Sending ${event}`, isFailure: false }
			const result = await sendMutation.mutateAsync([event])
			const path = formatStatePath(result.path)
			const text = result.handled
				? `Now in ${path ?? 'no state'}`
				: `Ignored in ${path ?? 'no state'}`
			status = { text, isFailure: false }
		})

		if (outcome === 'failed') status = { text: `${event} failed`, isFailure: true }
	}
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="SendEvent"
	api={ResourceTriplets.StateMachine}
	queries={[definitionQuery]}
	mutations={[sendMutation]}
>
	{#if definitionQuery.data !== undefined && events.length === 0}
		<p class="text-subtle-2 text-xs">No events defined</p>
	{/if}
	{#if events.length > 0}
		<div class="flex flex-wrap items-center gap-2">
			<div
				class="flex flex-wrap gap-2"
				role="group"
				aria-label="Events"
			>
				{#each events as event (event)}
					<HeldBack reason={busyReason}>
						{#snippet children(heldBack)}
							<button
								class="button button-dark button-compact"
								type="button"
								{...heldBack}
								onclick={() => send(event)}
							>
								{event}
							</button>
						{/snippet}
					</HeldBack>
				{/each}
			</div>
			<!-- The fixed basis picks the line by the room the buttons leave, never by the text. -->
			<div class="min-w-0 flex-1 basis-40">
				<StatusLine
					text={status.text}
					isFailure={status.isFailure}
				/>
			</div>
		</div>
	{/if}
</ApiSection>
