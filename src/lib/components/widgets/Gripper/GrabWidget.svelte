<!--
@component
Closes the gripper to grab, using `grab`. It shares the motion group with Open, GoToInputs, and OpenGrab, since grabbing contradicts each of them. While one call is in flight the others are disabled, and a press is dropped, never queued. The call resolves with no value, so Holding Something is the widget that says whether the grab closed on an object.
-->
<script lang="ts">
	import { GripperClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { untrack } from 'svelte'

	import Grab from './Grab.svelte'
	import { useGripperState } from './gripper-state'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		GripperClient,
		() => partID,
		() => resourceName
	)

	const grabMutation = createResourceMutation(client, 'grab')
	const { motion } = untrack(() => useGripperState(partID, resourceName))

	let status = $state({ text: '', isFailure: false })

	async function grab() {
		const outcome = await motion.run(() => {
			status = { text: 'Grabbing', isFailure: false }
			return grabMutation.mutateAsync([])
		})

		if (outcome === undefined) return
		status = {
			text: outcome === 'succeeded' ? 'Grab finished' : 'Grab failed',
			isFailure: outcome !== 'succeeded',
		}
	}
</script>

<ApiSection
	class="grow-0 flex-col gap-2"
	method="Grab"
	api={ResourceTriplets.Gripper}
	mutations={[grabMutation]}
>
	<div class="flex items-center gap-2">
		<div class="min-w-0 flex-1">
			<StatusLine
				text={status.text}
				isFailure={status.isFailure}
			/>
		</div>
		<Grab
			isBusy={motion.isBusy}
			ongrab={grab}
		/>
	</div>
</ApiSection>
