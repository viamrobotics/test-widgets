<!--
@component
Stops the motor immediately, using `stop`. It joins no conflict group, so it always sends, even while another motion call is in flight.
-->
<script lang="ts">
	import { MotorClient } from '@viamrobotics/sdk'
	import Stop from '#lib/components/Stop.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<Stop
	client={MotorClient}
	api={ResourceTriplets.Motor}
	{partID}
	{resourceName}
/>
