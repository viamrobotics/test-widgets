<script lang="ts">
	import { ArmClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { createRefetchIntervalStore } from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import GetJointPositions from './GetJointPositions.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		ArmClient,
		() => partID,
		() => resourceName
	)

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'arm/getJointPositions'
	)

	const query = createResourceQuery(client, 'getJointPositions', () => ({
		refetchInterval: refetchInterval.current,
	}))
</script>

<ApiSection
	method="GetJointPositions"
	api={ResourceTriplets.Arm}
	queries={[query]}
	class="grow flex-col gap-2"
>
	{#if query.data}
		<GetJointPositions positions={query.data.values} />
	{/if}
	<div class="mt-auto">
		<RefetchController
			{refetchInterval}
			queries={[query]}
		/>
	</div>
</ApiSection>
