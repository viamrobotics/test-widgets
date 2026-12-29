<!--
@component
Shows what the arm supports, read with `getProperties`, such as manual mode and Cartesian commands. It joins no conflict group and is a query, so it stays live while a move is in flight. It reads once, retrying until the first answer, and Refresh reads again.
-->
<script lang="ts">
	import { ArmClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import RefreshButton from '#lib/components/RefreshButton.svelte'
	import { useRetryUntilRead } from '#lib/components/retry-until-read.svelte.js'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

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

	// The properties do not change while the arm runs, so they are read once.
	const query = createResourceQuery(client, 'getProperties', { refetchInterval: false })
	useRetryUntilRead(query)

	function supportText(supported: boolean | undefined) {
		if (supported === undefined) return undefined
		return supported ? 'Supported' : 'Not supported'
	}

	const rows = $derived([
		{ label: 'Manual mode', text: supportText(query.data?.supportManualMode) },
		{ label: 'Cartesian commands', text: supportText(query.data?.supportCartesianCommands) },
	])
</script>

<ApiSection
	class="min-w-0 grow flex-col gap-2"
	method="GetProperties"
	api={ResourceTriplets.Arm}
	queries={[query]}
>
	{#snippet actions()}
		<RefreshButton
			label="Refresh properties"
			queries={[query]}
		/>
	{/snippet}
	<div
		aria-label="Properties"
		class="field-grid gap-y-1"
		role="group"
	>
		{#each rows as row (row.label)}
			<ReadoutRow
				label={row.label}
				value={row.text}
			/>
		{/each}
	</div>
</ApiSection>
