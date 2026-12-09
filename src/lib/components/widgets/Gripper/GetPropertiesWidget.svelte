<!--
@component
Shows whether the gripper supports percent open, using `getProperties`. `Gripper.PercentOpen`, `Gripper.GetPercentOpen`, and `Gripper.SetPercentOpen` read the same answer to decide what they offer. It is a read, so it joins no conflict group, and it polls at a rate the person picks. It takes no config props.
-->
<script lang="ts">
	import { GripperClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { createRefetchIntervalStore } from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import SupportRow from '#lib/components/SupportRow.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		GripperClient,
		() => partID,
		() => resourceName
	)

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'gripper/getProperties'
	)

	const propertiesQuery = createResourceQuery(client, 'getProperties', () => ({
		refetchInterval: refetchInterval.current,
	}))
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="GetProperties"
	api={ResourceTriplets.Gripper}
	queries={[propertiesQuery]}
>
	<div
		aria-label="Properties"
		class="field-grid gap-y-1"
		role="group"
	>
		<SupportRow
			label="Percent open"
			isSupported={propertiesQuery.data?.percentOpenSupported}
		/>
	</div>
	<div class="mt-auto">
		<RefetchController
			{refetchInterval}
			queries={[propertiesQuery]}
		/>
	</div>
</ApiSection>
