<!--
@component
Picks the switch's position, using `setPosition`, and reads the current position and the labels with `getPosition` and `getNumberOfPositions`. Every pick shares one position group, since two picks in flight would contradict each other. While one is in flight the others are disabled, and a press is dropped, never queued, and the reads stay live. The picks draw as a toggle group, or as a select when the group does not fit the width, and a status line reads `Sending <label>.` while a pick is in flight. The selection follows `getPosition`, which is read again once the pick settles.
-->
<script lang="ts">
	import { SwitchClient } from '@viamrobotics/sdk'
	import {
		createResourceClient,
		createResourceMutation,
		createResourceQuery,
	} from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { createRefetchIntervalStore } from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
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

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'switch/getPosition'
	)

	const positionQuery = createResourceQuery(client, 'getPosition', () => ({
		refetchInterval: refetchInterval.current,
	}))

	const numberOfPositionsQuery = createResourceQuery(client, 'getNumberOfPositions')

	const setPositionMutation = createResourceMutation(client, 'setPosition')

	const { position } = untrack(() => useSwitchState(partID, resourceName))

	let statusText = $state('')

	// No optimistic write: the selection follows GetPosition, re-read once SetPosition settles.
	async function onSelect(index: number, label: string) {
		const outcome = await position.run(() => {
			statusText = `Sending ${label}.`
			return setPositionMutation.mutateAsync([index])
		})

		if (outcome === undefined) return
		statusText = outcome === 'succeeded' ? `Set to ${label}.` : 'Set position failed'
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
			<StatusLine text={statusText} />
		</div>
	{/if}
	<div class="mt-auto">
		<RefetchController
			{refetchInterval}
			queries={[positionQuery]}
		/>
	</div>
</ApiSection>
