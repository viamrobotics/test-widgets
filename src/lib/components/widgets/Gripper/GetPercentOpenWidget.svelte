<!--
@component
Shows how far open the gripper is, from 0% closed to 100% open, using `getPercentOpen`, with poll controls for the refresh. It reads `getProperties` once and only polls the opening for a gripper that reports percent open support. A gripper without it, or a viam-server too old to answer, shows a hint in place of the poll controls. It is a read, so it joins no conflict group. It takes no config props.
-->
<script lang="ts">
	import { GripperClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { PERCENT } from '#lib/components/percent.js'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { createRefetchIntervalStore } from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { formatNumeric } from '#lib/format.js'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import { PERCENT_OPEN_UNSUPPORTED_HINT, readPercentOpenSupport } from './percent-open-support'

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
		'gripper/getPercentOpen'
	)

	const propertiesQuery = createResourceQuery(client, 'getProperties', { refetchInterval: false })
	const support = $derived(readPercentOpenSupport(propertiesQuery))

	const percentOpenQuery = createResourceQuery(client, 'getPercentOpen', () => ({
		enabled: support === 'supported',
		refetchInterval: refetchInterval.current,
	}))

	const percentOpen = $derived(
		percentOpenQuery.data === undefined
			? undefined
			: formatNumeric(percentOpenQuery.data * PERCENT, 0)
	)
</script>

<ApiSection
	class="grow flex-col gap-1"
	method="GetPercentOpen"
	api={ResourceTriplets.Gripper}
	queries={[propertiesQuery, percentOpenQuery]}
>
	<div class="field-grid">
		<ReadoutRow
			label="Percent open"
			value={percentOpen}
			suffix="%"
		/>
	</div>
	{#if support === 'unsupported'}
		<p class="text-subtle-1 text-xs">
			{PERCENT_OPEN_UNSUPPORTED_HINT}
		</p>
	{/if}
	{#if support === 'supported'}
		<div class="mt-auto">
			<RefetchController
				{refetchInterval}
				queries={[percentOpenQuery]}
			/>
		</div>
	{/if}
</ApiSection>
