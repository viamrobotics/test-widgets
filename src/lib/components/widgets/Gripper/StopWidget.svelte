<!--
@component
Stops the gripper immediately, using `stop`. It joins no conflict group, so it always sends, even while another motion call is in flight. It also drops a percent open that `Gripper.PercentOpen` queued behind its call in flight, so that value is not sent after the stop.
-->
<script lang="ts">
	import { GripperClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import StopButton from '#lib/components/StopButton.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { untrack } from 'svelte'

	import { useGripperState } from './gripper-state'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		GripperClient,
		() => partID,
		() => resourceName
	)

	const stopMutation = createResourceMutation(client, 'stop')

	const { holdCancel } = untrack(() => useGripperState(partID, resourceName))

	function stop() {
		holdCancel.raise()
		stopMutation.mutate([])
	}
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="Stop"
	api={ResourceTriplets.Gripper}
	mutations={[stopMutation]}
>
	<StopButton onstop={stop} />
</ApiSection>
