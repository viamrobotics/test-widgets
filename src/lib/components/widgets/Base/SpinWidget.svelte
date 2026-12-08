<!--
@component
Turns the base in place by an angle at an angular speed, using `spin`. It joins the `motion` conflict group, so it is disabled while another base call is in flight, and a press during its own call is dropped, never queued.
-->
<script lang="ts">
	import { BaseClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { untrack } from 'svelte'

	import { useBaseState } from './base-state'
	import Spin from './Spin.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		BaseClient,
		() => partID,
		() => resourceName
	)

	const spinMutation = createResourceMutation(client, 'spin')
	const { motion } = untrack(() => useBaseState(partID, resourceName))
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="Spin"
	api={ResourceTriplets.Base}
	mutations={[spinMutation]}
>
	<Spin
		spin={(angleDeg: number, degsPerSec: number) => {
			void motion.run(() => spinMutation.mutateAsync([angleDeg, degsPerSec]))
		}}
		isBusy={motion.isBusy}
	/>
</ApiSection>
