<!--
@component
Opens the gripper, using `open`. It shares the motion group with Grab, GoToInputs, and OpenGrab, since opening contradicts each of them. While one call is in flight the others are disabled, and a press is dropped, never queued.
-->
<script lang="ts">
	import { GripperClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { untrack } from 'svelte'

	import { useGripperState } from './gripper-state'
	import Open from './Open.svelte'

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

	const openMutation = createResourceMutation(client, 'open')
	const { motion } = untrack(() => useGripperState(partID, resourceName))

	let status = $state({ text: '', isFailure: false })

	async function open() {
		const outcome = await motion.run(() => {
			status = { text: 'Opening', isFailure: false }
			return openMutation.mutateAsync([])
		})

		if (outcome === undefined) return
		status = {
			text: outcome === 'succeeded' ? 'Opened' : 'Open failed',
			isFailure: outcome !== 'succeeded',
		}
	}
</script>

<ApiSection
	class="grow-0 flex-col gap-2"
	method="Open"
	api={ResourceTriplets.Gripper}
	mutations={[openMutation]}
>
	<div class="flex items-center gap-2">
		<div class="min-w-0 flex-1">
			<StatusLine
				text={status.text}
				isFailure={status.isFailure}
			/>
		</div>
		<Open
			isBusy={motion.isBusy}
			onopen={open}
		/>
	</div>
</ApiSection>
