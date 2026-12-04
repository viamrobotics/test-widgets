<script lang="ts">
	import { mdiRefresh } from '@mdi/js'
	import { Icon } from '@viamrobotics/prime-ui'
	import { createRobotQuery, useRobotClient } from '@viamrobotics/svelte-sdk'
	import ConnectionStatus from '#lib/components/ConnectionStatus.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'

	import { movableFrameNames, parentFrame, referenceFrameNames } from './frame-system-config'
	import FrameSelect from './FrameSelect.svelte'
	import MoveForm from './MoveForm.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const REFRESH_BUSY_REASON = 'Wait for the frames to finish loading.'

	const robotClient = useRobotClient(() => partID)
	// Read once. The machine watcher refetches it when the config changes, and Refresh reads it again.
	const frameSystem = createRobotQuery(robotClient, 'frameSystemConfig', {
		refetchInterval: false,
		staleTime: Infinity,
	})

	const refreshReason = $derived(frameSystem.isFetching ? REFRESH_BUSY_REASON : undefined)

	const refresh = () => {
		if (refreshReason !== undefined) return
		void frameSystem.refetch()
	}

	const frameNames = $derived(movableFrameNames(frameSystem.data))
	const destinationOptions = $derived(referenceFrameNames(frameSystem.data))

	let selectedFrame = $state<string>()
	const frameName = $derived(selectedFrame ?? frameNames[0] ?? '')

	let selectedDestination = $state<string>()
	const destination = $derived(selectedDestination ?? parentFrame(frameSystem.data, frameName))
</script>

<ConnectionStatus {partID}>
	{#snippet connected()}
		<MoveForm
			{partID}
			{resourceName}
			{frameName}
			{destination}
			queries={[frameSystem]}
		>
			<FrameSelect
				value={frameName}
				options={frameNames}
				label="Component"
				onChange={(value) => {
					selectedFrame = value
					// reset the destination to the newly selected frame's parent
					selectedDestination = undefined
				}}
			/>
			<FrameSelect
				value={destination}
				options={destinationOptions}
				label="Destination frame"
				onChange={(value) => {
					selectedDestination = value
				}}
			/>
			<div class="flex justify-end">
				<HeldBack reason={refreshReason}>
					{#snippet children(heldBack)}
						<button
							type="button"
							class="icon-button size-6"
							aria-label="Refresh frames"
							{...heldBack}
							onclick={refresh}
						>
							<Icon
								icon={mdiRefresh}
								size="sm"
							/>
						</button>
					{/snippet}
				</HeldBack>
			</div>
		</MoveForm>
	{/snippet}
</ConnectionStatus>
