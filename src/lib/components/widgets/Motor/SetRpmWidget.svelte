<!--
@component
Sets the motor to a speed in revolutions per minute and leaves it running until stopped, using `setRPM`. It joins the `motion` conflict group, so it is held back while another motion call is in flight.
-->
<script lang="ts">
	import { MotorClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import { useMotorState } from './motor-state'
	import SetRPM from './SetRpm.svelte'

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

	const setRpmMutation = createResourceMutation(client, 'setRPM')
	// A change of part or resource swaps the guard with it.
	const motionOf = useMotorState(
		() => partID,
		() => resourceName
	)

	const motion = $derived(motionOf().motion)

	function setRPM(rpm: number) {
		void motion.run(() => setRpmMutation.mutateAsync([rpm]))
	}
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="SetRPM"
	api={ResourceTriplets.Motor}
	mutations={[setRpmMutation]}
>
	<SetRPM
		{setRPM}
		isBusy={motion.isBusy}
	/>
</ApiSection>
