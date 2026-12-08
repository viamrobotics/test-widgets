<!--
@component
Shows whether the arm is moving, read with `isMoving`. It is a read, so it joins no conflict group and stays live while a move is in flight.
-->
<script lang="ts">
	import { ArmClient } from '@viamrobotics/sdk'
	import IsMoving from '#lib/components/IsMoving.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<IsMoving
	client={ArmClient}
	api={ResourceTriplets.Arm}
	{partID}
	{resourceName}
/>
