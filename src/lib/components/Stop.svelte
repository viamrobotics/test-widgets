<script lang="ts">
	import type { Arm, Base, Gantry, Gripper, Motor, Servo } from '@viamrobotics/sdk'
	import type { ResourceTriplet } from '#lib/resource-triplet.js'
	import type { Snippet } from 'svelte'

	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'

	import type { Client } from './movable-resource.ts'

	import ApiSection from './ApiSection.svelte'
	import StopButton from './StopButton.svelte'

	interface Props {
		client: Client
		partID: string
		resourceName: string
		api: ResourceTriplet
		children?: Snippet
	}

	const { client: clientClass, partID, resourceName, api, children }: Props = $props()

	const client = $derived(
		createResourceClient<Arm | Base | Gantry | Gripper | Motor | Servo>(
			clientClass,
			() => partID,
			() => resourceName
		)
	)

	const stopMutation = $derived(createResourceMutation(client, 'stop'))
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="Stop"
	{api}
	mutations={[stopMutation]}
>
	<StopButton
		onstop={() => {
			stopMutation.mutate([])
		}}
	/>

	<!-- snippet for additional actuation info Ex: Motor's IsPowered & GetPosition -->
	{@render children?.()}
</ApiSection>
