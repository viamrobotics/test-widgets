<!--
@component
Stops the state machine, using `stop`. The machine stays in its state, answers `getState` as stopped, and takes no event until `StateMachine.Reset`. It joins no conflict group, so it always sends. Its status line reports a failed stop. It takes no config props.
-->
<script lang="ts">
	import { StateMachineClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import StopRow from '#lib/components/StopRow.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		StateMachineClient,
		() => partID,
		() => resourceName
	)

	const stopMutation = createResourceMutation(client, 'stop')
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="Stop"
	api={ResourceTriplets.StateMachine}
	mutations={[stopMutation]}
>
	<StopRow
		onstop={() => stopMutation.mutateAsync([])}
		successText="Stopped"
	/>
</ApiSection>
