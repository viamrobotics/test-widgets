<!--
@component
Shows whether the gripper supports percent open, using `getProperties`. `Gripper.PercentOpen`, `Gripper.GetPercentOpen`, and `Gripper.SetPercentOpen` read the same answer to decide what they offer. It is a read, so it joins no conflict group. It reads once, retrying until the first answer, and Refresh reads again. It takes no config props.
-->
<script lang="ts">
	import { GripperClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import RefreshButton from '#lib/components/RefreshButton.svelte'
	import { useRetryUntilRead } from '#lib/components/retry-until-read.svelte.js'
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

	// The properties do not change while the gripper runs, so they are read once.
	const propertiesQuery = createResourceQuery(client, 'getProperties', { refetchInterval: false })
	useRetryUntilRead(propertiesQuery)
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="GetProperties"
	api={ResourceTriplets.Gripper}
	queries={[propertiesQuery]}
>
	{#snippet actions()}
		<RefreshButton
			label="Refresh properties"
			queries={[propertiesQuery]}
		/>
	{/snippet}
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
</ApiSection>
