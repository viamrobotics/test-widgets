<!--
@component
Shows whether the gripper is moving, using `isMoving`. It only reads, so it joins no conflict group and stays live while the gripper moves. It polls, with Pause and Refresh to control the rate.
-->
<script lang="ts">
	import { GripperClient } from '@viamrobotics/sdk'
	import IsMoving from '#lib/components/IsMoving.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<IsMoving
	client={GripperClient}
	api={ResourceTriplets.Gripper}
	{partID}
	{resourceName}
/>
