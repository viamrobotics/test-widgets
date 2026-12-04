<script lang="ts">
	import { ArmClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import StopButton from '#lib/components/StopButton.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { untrack } from 'svelte'

	import { useArmState } from './arm-state.svelte'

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

	// Stop is in no group, so it always sends. It ends Jog's and Joints' holds first, so no further segment goes out.
	let statusText = $state('')
	let latestPress = 0

	// A press clears the last failure. Only the newest press writes one, since Stop can overlap itself.
	const sendStop = async () => {
		holdCancel.raise()
		latestPress += 1
		const press = latestPress
		statusText = ''
		try {
			await stopMutation.mutateAsync([])
		} catch {
			// The section's error indicator carries the error itself.
			if (press === latestPress) statusText = 'Stop failed'
		}
	}

	const stop = () => {
		void sendStop()
	}
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="Stop"
	api={ResourceTriplets.Arm}
	mutations={[stopMutation]}
>
	<StopButton onStop={stop} />
	<StatusLine text={statusText} />
</ApiSection>
