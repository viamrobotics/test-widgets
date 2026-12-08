<!--
@component
Shows the gripper's current inputs as one readout per input, using `getCurrentInputs`. It only reads, so it joins no conflict group. It polls, with Pause and Refresh to control the rate. The gripper must report inputs, or the list stays empty.
-->
<script lang="ts">
	import { GripperClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { createRefetchIntervalStore } from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { Section } from '#lib/components/Section/index.js'
	import { formatNumeric } from '#lib/format.js'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const labelId = $props.id()

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'gripper/getCurrentInputs'
	)

	const client = createResourceClient(
		GripperClient,
		() => partID,
		() => resourceName
	)

	const currentInputsQuery = createResourceQuery(client, 'getCurrentInputs', () => ({
		refetchInterval: refetchInterval.current,
	}))

	const inputs = $derived(currentInputsQuery.data ?? [])
	const hasInputs = $derived(inputs.length > 0)
</script>

<ApiSection
	class="min-w-0 grow flex-col gap-2"
	method="GetCurrentInputs"
	api={ResourceTriplets.Gripper}
	queries={[currentInputsQuery]}
>
	<div
		aria-labelledby={labelId}
		class="field-grid gap-y-1"
		role="group"
	>
		<span
			id={labelId}
			class="sr-only"
		>
			Current inputs
		</span>
		{#if hasInputs}
			<!-- inputs are just the index in the list of values, we need to use index for the key -->
			{#each inputs as input, index (index)}
				<ReadoutRow
					label="Input {index}"
					value={formatNumeric(input)}
				/>
			{/each}
		{:else}
			<ReadoutRow
				label="Inputs"
				value={undefined}
			/>
		{/if}
	</div>
	<div class="mt-auto flex flex-col gap-1">
		<Section.Text>Units come from the gripper's kinematics</Section.Text>
		<RefetchController
			{refetchInterval}
			queries={[currentInputsQuery]}
		/>
	</div>
</ApiSection>
