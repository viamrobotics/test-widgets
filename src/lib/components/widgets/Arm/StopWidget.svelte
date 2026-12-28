<!--
@component
Stops the arm immediately, using `stop`. It joins no conflict group, so it always sends, even while a move is in flight. It also ends any hold in progress in `Arm.Jog`, `Arm.Joints`, or `Arm.MoveToJointPositions` first, wherever they render, so no further segment goes out.
-->
<script lang="ts">
	import { ArmClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import StopButton from '#lib/components/StopButton.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { untrack } from 'svelte'

	import { useArmState } from './arm-state'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		ArmClient,
		() => partID,
		() => resourceName
	)

	const stopMutation = createResourceMutation(client, 'stop')

	const { holdCancel } = untrack(() => useArmState(partID, resourceName))

	let latestPress = 0

	// Stop is in no group, so it always sends. It ends Jog's and Joints' holds first, so no further segment goes out.
	let hasFailed = $state(false)
	const statusText = $derived(hasFailed ? 'Stop failed' : '')

	// A press clears the last failure. Only the newest press writes one, since Stop can overlap itself.
	async function sendStop() {
		holdCancel.raise()
		latestPress += 1
		const press = latestPress
		hasFailed = false
		try {
			await stopMutation.mutateAsync([])
		} catch {
			// The section's error indicator carries the error itself.
			if (press === latestPress) hasFailed = true
		}
	}

	function stop() {
		void sendStop()
	}
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="Stop"
	api={ResourceTriplets.Arm}
	mutations={[stopMutation]}
>
	<StopButton onstop={stop} />
	<StatusLine
		text={statusText}
		isFailure={hasFailed}
	/>
</ApiSection>
