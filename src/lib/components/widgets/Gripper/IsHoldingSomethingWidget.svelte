<!--
@component
Shows whether the gripper holds something as a Holding or Empty badge, using `isHoldingSomething`. It only reads, so it joins no conflict group and stays live while the gripper moves. It polls, with Pause and Refresh to control the rate.
-->
<script lang="ts">
	import { GripperClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { createRefetchIntervalStore } from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'gripper/isHoldingSomething'
	)

	const client = createResourceClient(
		GripperClient,
		() => partID,
		() => resourceName
	)

	const query = createResourceQuery(client, 'isHoldingSomething', () => ({
		refetchInterval: refetchInterval.current,
	}))

	const badgeTone = $derived(query.data ? 'badge-success' : 'badge-neutral')

	const badgeText = $derived.by(() => {
		if (query.data === undefined) return '-'
		return query.data ? 'Holding' : 'Empty'
	})
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="IsHoldingSomething"
	api={ResourceTriplets.Gripper}
	queries={[query]}
>
	<span
		class={['badge w-fit', badgeTone]}
		role="status"
	>
		{badgeText}
	</span>
	<div class="mt-auto">
		<RefetchController
			{refetchInterval}
			queries={[query]}
		/>
	</div>
</ApiSection>
