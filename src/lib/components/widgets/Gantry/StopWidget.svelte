<!--
@component
Stops the gantry immediately, using `stop`. It joins no conflict group, so it always sends, even while a move or a homing is in flight. It also ends a `Gantry.QuickMove` hold in progress first, so no further step goes out. It takes no config props.
-->
<script lang="ts">
	import { GantryClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import StopRow from '#lib/components/StopRow.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { untrack } from 'svelte'

	import { useGantryState } from './gantry-state.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		GantryClient,
		() => partID,
		() => resourceName
	)

	const stopMutation = createResourceMutation(client, 'stop')

	const { holdCancel } = untrack(() => useGantryState(partID, resourceName))

	// Stop is in no group, so it always sends. It ends QuickMove's hold first, so no further step goes out.
	function stop() {
		holdCancel.raise()
		return stopMutation.mutateAsync([])
	}
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="Stop"
	api={ResourceTriplets.Gantry}
	mutations={[stopMutation]}
>
	<StopRow onstop={stop} />
</ApiSection>
