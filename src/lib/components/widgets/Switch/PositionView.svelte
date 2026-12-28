<!--
@component
Picks the switch's position, using `setPosition`, and reads the current position and the labels with `getPosition` and `getNumberOfPositions`. Every pick shares one position group, since two picks in flight would contradict each other. While one is in flight the others are disabled, and a press is dropped, never queued, and the reads stay live. The picks draw as a toggle group, or as a select when the group does not fit the width, and a status line reads `Sending <label>.` while a pick is in flight. The selection follows `getPosition`, which polls every 500 ms and is read again once the pick settles.
-->
<script lang="ts">
	import { SwitchClient } from '@viamrobotics/sdk'
	import {
		createResourceClient,
		createResourceMutation,
		createResourceQuery,
	} from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { STATUS_POLL_INTERVAL_MS } from '#lib/components/status-poll-interval.js'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { untrack } from 'svelte'

	import Position from './Position.svelte'
	import { useSwitchState } from './switch-state.ts'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		SwitchClient,
		() => partID,
		() => resourceName
	)

	const positionQuery = createResourceQuery(client, 'getPosition', {
		refetchInterval: STATUS_POLL_INTERVAL_MS,
	})

	const numberOfPositionsQuery = createResourceQuery(client, 'getNumberOfPositions')

	const setPositionMutation = createResourceMutation(client, 'setPosition')

	const { position } = untrack(() => useSwitchState(partID, resourceName))

	let status = $state({ text: '', isFailure: false })

	// No optimistic write: the selection follows GetPosition, re-read once SetPosition settles.
	async function onSelect(index: number, label: string) {
		const outcome = await position.run(() => {
			status = { text: `Sending ${label}.`, isFailure: false }
			return setPositionMutation.mutateAsync([index])
		})

		if (outcome === undefined) return
		status = {
			text: outcome === 'succeeded' ? `Set to ${label}.` : 'Set position failed',
			isFailure: outcome !== 'succeeded',
		}
		void positionQuery.refetch()
	}
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="SetPosition"
	api={ResourceTriplets.Switch}
	queries={[positionQuery, numberOfPositionsQuery]}
	mutations={[setPositionMutation]}
>
	{#if positionQuery.data !== undefined && numberOfPositionsQuery.data !== undefined}
		{@const labels = numberOfPositionsQuery.data[1]}
		<div class="flex w-full min-w-0 flex-col gap-1">
			<Position
				numPositions={numberOfPositionsQuery.data[0]}
				{labels}
				currentPosition={positionQuery.data}
				isBusy={position.isBusy}
				onselect={(index) => onSelect(index, labels[index] ?? String(index))}
			/>
			<StatusLine
				text={status.text}
				isFailure={status.isFailure}
			/>
		</div>
	{/if}
</ApiSection>
