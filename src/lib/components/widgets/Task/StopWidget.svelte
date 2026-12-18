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

	let statusText = $state('')

	// Only the newest press writes the status, since Stop can overlap itself.
	async function sendStop() {
		latestPress += 1
		const press = latestPress
		statusText = ''
		try {
			await stopMutation.mutateAsync([])
			if (press === latestPress) statusText = 'Stopped'
		} catch {
			if (press === latestPress) statusText = 'Stop failed'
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
	<StatusLine text={statusText} />
</ApiSection>
