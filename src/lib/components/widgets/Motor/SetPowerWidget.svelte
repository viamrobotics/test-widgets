<!--
@component
Sets the motor to a power fraction and leaves it running until stopped, using `setPower`. It joins the `motion` conflict group, so it is held back while another motion call is in flight.
-->
<script lang="ts">
	import { MotorClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import { useMotorState } from './motor-state'
	import SetPower from './SetPower.svelte'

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

	const setPowerMutation = createResourceMutation(client, 'setPower')
	// A change of part or resource swaps the guard with it.
	const motionOf = useMotorState(
		() => partID,
		() => resourceName
	)

	const motion = $derived(motionOf().motion)

	function setPower(power: number) {
		void motion.run(() => setPowerMutation.mutateAsync([power]))
	}
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="SetPower"
	api={ResourceTriplets.Motor}
	mutations={[setPowerMutation]}
>
	<SetPower
		{setPower}
		isBusy={motion.isBusy}
	/>
</ApiSection>
