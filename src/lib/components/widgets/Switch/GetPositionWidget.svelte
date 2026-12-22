<!--
@component
Shows the switch's current position, using `getPosition`. It only reads, so it joins no conflict group and stays live while a pick is in flight. It polls every 500 ms.
-->
<script lang="ts">
	import { SwitchClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { STATUS_POLL_INTERVAL_MS } from '#lib/components/status-poll-interval.js'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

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
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="GetPosition"
	api={ResourceTriplets.Switch}
	queries={[positionQuery]}
>
	<ReadoutRow
		label="Position"
		value={positionQuery.data?.toString()}
	/>
</ApiSection>
