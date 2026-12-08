<!--
@component
Shows whether the gantry is moving, with `isMoving`. It is a read, so it joins no conflict group and stays live while a move is in flight. It takes no config props.
-->
<script lang="ts">
	import { GantryClient } from '@viamrobotics/sdk'
	import IsMoving from '#lib/components/IsMoving.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<IsMoving
	client={GantryClient}
	api={ResourceTriplets.Gantry}
	{partID}
	{resourceName}
/>
