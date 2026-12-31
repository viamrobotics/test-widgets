<!--
@component
Moves every axis to the positions and speeds typed into a form, with `moveToPosition`. The form follows `getPosition`, read every 500 ms, and an edited field holds its value until it is reset. Reset fields drops every edit, so positions follow the gantry again and speeds return to 50 mm/s. It joins the motion conflict group with `Gantry.Home` and `Gantry.QuickMove`. Every move carries every axis, so two moves contradict. While one call is in flight the other members are disabled and a press is dropped, never queued. Execute is held back while the last position read failed, because an unedited axis would be sent to an old position. It takes no config props.
-->
<script lang="ts">
	import { GantryClient } from '@viamrobotics/sdk'
	import {
		createResourceClient,
		createResourceMutation,
		createResourceQuery,
	} from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { untrack } from 'svelte'

	import { useGantryState } from './gantry-state.svelte'
	import MoveToPosition from './MoveToPosition.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		GantryClient,
		() => partID,
		() => resourceName
	)

	// A move sends every axis, so an unedited one needs its live position, or the move would send it back to an old one.
	const positionQuery = createResourceQuery(client, 'getPosition', {
		refetchInterval: 500,
	})

	const moveMutation = createResourceMutation(client, 'moveToPosition')
	const { motion } = untrack(() => useGantryState(partID, resourceName))

	let hasFailed = $state(false)

	async function moveTo(newPos: number[], speeds: number[]) {
		hasFailed = false
		const outcome = await motion.run(() => moveMutation.mutateAsync([newPos, speeds]))
		hasFailed = outcome === 'failed'
	}
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="MoveToPosition"
	api={ResourceTriplets.Gantry}
	queries={[positionQuery]}
	mutations={[moveMutation]}
>
	{#if positionQuery.data !== undefined}
		<MoveToPosition
			positions={positionQuery.data}
			moveToPosition={(newPos: number[], speeds: number[]) => {
				void moveTo(newPos, speeds)
			}}
			isBusy={motion.isBusy}
			hasReadFailed={positionQuery.isError}
			{hasFailed}
		/>
	{/if}
</ApiSection>
