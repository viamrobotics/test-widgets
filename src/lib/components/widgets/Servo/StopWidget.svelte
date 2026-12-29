<!--
@component
Stops the servo immediately, using `stop`. It joins no conflict group, so it always sends, even while a move is in flight. It also clears the last commanded angle and drops a `Servo.QuickMove` target not yet sent, so the next jog starts from the read position.
-->
<script lang="ts">
	import { ServoClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import StopRow from '#lib/components/StopRow.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { untrack } from 'svelte'

	import { useServoState } from './servo-state.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		ServoClient,
		() => partID,
		() => resourceName
	)

	const stopMutation = createResourceMutation(client, 'stop')

	const { commanded, holdCancel } = untrack(() => useServoState(partID, resourceName))

	// Stop is in no group, so it always sends. A stopped servo is not at its commanded angle, so
	// QuickMove's next jog starts from the read position, and a jog target not yet sent is dropped.
	function stop() {
		holdCancel.raise()
		commanded.degrees = undefined
		return stopMutation.mutateAsync([])
	}
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="Stop"
	api={ResourceTriplets.Servo}
	mutations={[stopMutation]}
>
	<StopRow onstop={stop} />
</ApiSection>
