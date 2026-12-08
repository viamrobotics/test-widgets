<!--
@component
Shows the end effector pose in the arm's own frame, read with `getEndPosition`. It joins no conflict group and is a query, so it stays live while a move is in flight. It polls, and the refresh controls pause it or read once.
-->
<script lang="ts">
	import { ArmClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import CopyButton from '#lib/components/CopyButton.svelte'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { createRefetchIntervalStore } from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { formatNumeric } from '#lib/format.js'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const labelId = $props.id()

	const client = createResourceClient(
		ArmClient,
		() => partID,
		() => resourceName
	)

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'arm/getEndPosition'
	)

	const query = createResourceQuery(client, 'getEndPosition', () => ({
		refetchInterval: refetchInterval.current,
	}))

	const pose = $derived(query.data)

	const readouts = $derived([
		{ label: 'X', value: pose?.x, suffix: 'mm' },
		{ label: 'Y', value: pose?.y, suffix: 'mm' },
		{ label: 'Z', value: pose?.z, suffix: 'mm' },
		{ label: 'OX', value: pose?.oX },
		{ label: 'OY', value: pose?.oY },
		{ label: 'OZ', value: pose?.oZ },
		{ label: 'Theta', value: pose?.theta, suffix: '°' },
	])

	const copyData = $derived(
		pose
			? JSON.stringify({
					x: pose.x,
					y: pose.y,
					z: pose.z,
					oX: pose.oX,
					oY: pose.oY,
					oZ: pose.oZ,
					theta: pose.theta,
				})
			: ''
	)
</script>

<ApiSection
	class="min-w-0 grow flex-col gap-2"
	method="GetEndPosition"
	api={ResourceTriplets.Arm}
	queries={[query]}
>
	<div class="flex min-w-0 flex-col gap-3">
		<div class="flex items-center gap-1">
			<span
				id={labelId}
				class="control-label min-w-0 flex-1 truncate"
			>
				Current Position
			</span>
			{#if pose}
				<CopyButton data={copyData} />
			{/if}
		</div>

		<div
			aria-labelledby={labelId}
			class="flex flex-col gap-1"
			role="group"
		>
			{#each readouts as readout (readout.label)}
				<ReadoutRow
					label={readout.label}
					value={readout.value === undefined ? undefined : formatNumeric(readout.value)}
					suffix={readout.suffix}
				/>
			{/each}
		</div>
	</div>
	<div class="mt-auto">
		<RefetchController
			{refetchInterval}
			queries={[query]}
		/>
	</div>
</ApiSection>
