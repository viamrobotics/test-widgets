<!--
@component
Stops the task's current run, using `stop`. It joins no conflict group, so it always sends, even while `Task.Run` has a run in flight. Its status line reports a failed stop. It takes no config props.
-->
<script lang="ts">
	import { TaskClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import StopRow from '#lib/components/StopRow.svelte'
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
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="Stop"
	api={ResourceTriplets.Task}
	mutations={[stopMutation]}
>
	<StopRow
		onstop={() => stopMutation.mutateAsync([])}
		successText="Stopped"
	/>
</ApiSection>
