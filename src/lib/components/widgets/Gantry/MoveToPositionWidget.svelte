<!--
@component
Moves every axis to the positions and speeds typed into a form, with `moveToPosition`. It reads `getPosition` once to fill the form and again after each move, whether the move landed or not, so the form shows where the gantry is. A timer would move the numbers under the person's hands, so it offers a Refresh button instead. It joins the motion conflict group with `Gantry.Home` and `Gantry.QuickMove`. Every move carries every axis, so two moves contradict. While one call is in flight the other members are disabled and a press is dropped, never queued. It takes no config props.
-->
<script lang="ts">
	import { mdiRefresh } from '@mdi/js'
	import { Icon } from '@viamrobotics/prime-ui'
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

	// The form edits against one read, so a timer would move the numbers under the person's hands.
	const positionQuery = createResourceQuery(client, 'getPosition', {
		refetchInterval: false,
	})

	const moveMutation = createResourceMutation(client, 'moveToPosition')
	const { motion } = untrack(() => useGantryState(partID, resourceName))

	async function moveTo(newPos: number[], speeds: number[]) {
		await motion.run(() => moveMutation.mutateAsync([newPos, speeds]))
		// Read again whether the move landed or not, so the form shows where the gantry is.
		await positionQuery.refetch()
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
		/>
	{/if}
	<div class="mt-auto flex items-center gap-2">
		<button
			aria-label="Refresh position"
			class="icon-button size-6"
			type="button"
			onclick={() => {
				void positionQuery.refetch()
			}}
		>
			<Icon
				icon={mdiRefresh}
				size="sm"
			/>
		</button>
		<span class="text-subtle-2 text-xs">Position is read once. Refresh to read it again.</span>
	</div>
</ApiSection>
