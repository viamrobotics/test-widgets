<!--
@component
Turns the motor a number of revolutions at a chosen speed, using `goFor`. It joins the `motion` conflict group, so it is held back while another motion call is in flight.
-->
<script lang="ts">
	import { MotorClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import GoFor from './GoFor.svelte'
	import { useMotorState } from './motor-state'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		MotorClient,
		() => partID,
		() => resourceName
	)

	const goForMutation = createResourceMutation(client, 'goFor')
	// A change of part or resource swaps the guard with it.
	const motionOf = useMotorState(
		() => partID,
		() => resourceName
	)

	const motion = $derived(motionOf().motion)
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="GoFor"
	api={ResourceTriplets.Motor}
	mutations={[goForMutation]}
>
	<GoFor
		goFor={(rpm: number, revolutions: number) => {
			void motion.run(() => goForMutation.mutateAsync([rpm, revolutions]))
		}}
		isBusy={motion.isBusy}
	/>
</ApiSection>
