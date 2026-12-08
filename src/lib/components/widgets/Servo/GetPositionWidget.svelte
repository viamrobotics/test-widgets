<!--
@component
Shows the servo's angle in degrees, using `getPosition`, and polls it with Pause and Refresh controls and a rate picker. It is a read, so it joins no conflict group.
-->
<script lang="ts">
	import { ServoClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { createRefetchIntervalStore } from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		ServoClient,
		() => partID,
		() => resourceName
	)

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'servo/getPosition'
	)

	const positionQuery = createResourceQuery(client, 'getPosition', () => ({
		refetchInterval: refetchInterval.current,
	}))

	const positionText = $derived(
		positionQuery.data === undefined ? undefined : String(Math.round(positionQuery.data))
	)
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="GetPosition"
	api={ResourceTriplets.Servo}
	queries={[positionQuery]}
>
	<ReadoutRow
		label="Position"
		value={positionText}
		suffix="°"
	/>
	<div class="mt-auto">
		<RefetchController
			{refetchInterval}
			queries={[positionQuery]}
		/>
	</div>
</ApiSection>
