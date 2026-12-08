<!--
@component
Shows the position of each axis, with `getPosition`. It polls, and the pause, refresh, and rate controls sit below the readout. It is a read, so it joins no conflict group. It takes no config props.
-->
<script lang="ts">
	import { GantryClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { createRefetchIntervalStore } from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import PositionAndLengths from './PositionAndLengths.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		GantryClient,
		() => partID,
		() => resourceName
	)

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'gantry/getPosition'
	)

	const positionQuery = createResourceQuery(client, 'getPosition', () => ({
		refetchInterval: refetchInterval.current,
	}))
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="GetPosition"
	api={ResourceTriplets.Gantry}
	queries={[positionQuery]}
>
	{@const positions = positionQuery.data}
	{#if positions !== undefined}
		<PositionAndLengths {positions} />
	{/if}
	<div class="mt-auto">
		<RefetchController
			{refetchInterval}
			queries={[positionQuery]}
		/>
	</div>
</ApiSection>
