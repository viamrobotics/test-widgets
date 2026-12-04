<script lang="ts">
	import { MotorClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import GoTo from './GoTo.svelte'
	import { useMotorState } from './motor-state.svelte'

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

	const goToMutation = createResourceMutation(client, 'goTo')
	// A change of part or resource swaps the guard with it.
	const motionOf = useMotorState(
		() => partID,
		() => resourceName
	)
	const motion = $derived(motionOf().motion)

	const goTo = (rpm: number, pos: number) => {
		void motion.run(() => goToMutation.mutateAsync([rpm, pos]))
	}
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="GoTo"
	api={ResourceTriplets.Motor}
	mutations={[goToMutation]}
>
	<GoTo
		{goTo}
		isBusy={motion.isBusy}
	/>
</ApiSection>
