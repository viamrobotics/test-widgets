<!--
@component
Sets the base's linear and angular power as fractions, using `setPower`. It joins the `motion` conflict group, so it is disabled while another base call is in flight, and a press during its own call is dropped, never queued.
-->
<script lang="ts">
	import { BaseClient, type Vector3 } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { untrack } from 'svelte'

	import { useBaseState } from './base-state'
	import SetPower from './SetPower.svelte'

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

	const setPowerMutation = createResourceMutation(client, 'setPower')
	const { motion } = untrack(() => useBaseState(partID, resourceName))
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="SetPower"
	api={ResourceTriplets.Base}
	mutations={[setPowerMutation]}
>
	<SetPower
		setPower={(linear: Vector3, angular: Vector3) => {
			void motion.run(() => setPowerMutation.mutateAsync([linear, angular]))
		}}
		isBusy={motion.isBusy}
	/>
</ApiSection>
