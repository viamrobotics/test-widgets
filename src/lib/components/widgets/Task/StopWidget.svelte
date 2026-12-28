<!--
@component
Stops the task's current run, using `stop`. It joins no conflict group, so it always sends, even while `Task.Run` has a run in flight. Its status line reports a failed stop. It takes no config props.
-->
<script lang="ts">
	import { TaskClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import StopButton from '#lib/components/StopButton.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		TaskClient,
		() => partID,
		() => resourceName
	)

	const stopMutation = createResourceMutation(client, 'stop')

	let latestPress = 0

	let status = $state({ text: '', isFailure: false })

	// Only the newest press writes the status, since Stop can overlap itself.
	async function sendStop() {
		latestPress += 1
		const press = latestPress
		status = { text: '', isFailure: false }
		try {
			await stopMutation.mutateAsync([])
			if (press === latestPress) status = { text: 'Stopped', isFailure: false }
		} catch {
			if (press === latestPress) status = { text: 'Stop failed', isFailure: true }
		}
	}

	function stop() {
		void sendStop()
	}
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="Stop"
	api={ResourceTriplets.Task}
	mutations={[stopMutation]}
>
	<StopButton onstop={stop} />
	<StatusLine
		text={status.text}
		isFailure={status.isFailure}
	/>
</ApiSection>
