<!--
@component
Shows whether the base is moving right now, using `isMoving`. It is a read, so it joins no conflict group and stays live during a motion call.
-->
<script lang="ts">
	import { BaseClient } from '@viamrobotics/sdk'
	import IsMoving from '#lib/components/IsMoving.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<IsMoving
	client={BaseClient}
	api={ResourceTriplets.Base}
	{partID}
	{resourceName}
/>
