<!--
@component
Stops the gripper immediately, using `stop`. It joins no conflict group, so it always sends, even while another motion call is in flight.
-->
<script lang="ts">
	import { GripperClient } from '@viamrobotics/sdk'
	import Stop from '#lib/components/Stop.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<Stop
	client={GripperClient}
	api={ResourceTriplets.Gripper}
	{partID}
	{resourceName}
/>
