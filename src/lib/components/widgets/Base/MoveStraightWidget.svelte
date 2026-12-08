<!--
@component
Drives the base in a straight line for a distance at a speed, using `moveStraight`. It joins the `motion` conflict group, so it is disabled while another base call is in flight, and a press during its own call is dropped, never queued.
-->
<script lang="ts">
	import { BaseClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { untrack } from 'svelte'

	import { useBaseState } from './base-state'
	import MoveStraight from './MoveStraight.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		BaseClient,
		() => partID,
		() => resourceName
	)

	const moveStraightMutation = createResourceMutation(client, 'moveStraight')

	const { motion } = untrack(() => useBaseState(partID, resourceName))

	function moveStraight(distanceMm: number, mmPerSec: number) {
		void motion.run(() => moveStraightMutation.mutateAsync([distanceMm, mmPerSec]))
	}
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="MoveStraight"
	api={ResourceTriplets.Base}
	mutations={[moveStraightMutation]}
>
	<MoveStraight
		{moveStraight}
		isBusy={motion.isBusy}
	/>
</ApiSection>
