<!--
@component
Moves a component of the machine to a pose in a destination frame, using `move`. The Component menu lists every movable frame in the frame system config, and the destination frame defaults to the component's parent. The pose editor fills with the component's current pose in the destination frame, and Refresh frames reads the frame system config again. It is the only mutation among the Motion widgets, so it shares no conflict group with another widget. It needs a machine with a frame system config. It takes `componentName`, the frame the Component menu starts on, which defaults to the first movable frame.
-->
<script
	lang="ts"
	module
>
	const REFRESH_BUSY_REASON = 'Wait for the frames to finish loading.'
</script>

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
		/**
		 * The frame the Component menu starts on, such as the component whose card holds the widget.
		 * A name that is not a movable frame is ignored.
		 * @default the first movable frame
		 */
		componentName?: string
	}

	const { partID, resourceName, componentName }: Props = $props()

	const robotClient = useRobotClient(() => partID)
	// Read once. The machine watcher refetches it when the config changes, and Refresh reads it again.
	const frameSystem = createRobotQuery(robotClient, 'frameSystemConfig', {
		refetchInterval: false,
		staleTime: Infinity,
	})

	let selectedFrame = $state<string>()
	let selectedDestination = $state<string>()

	const refreshReason = $derived(frameSystem.isFetching ? REFRESH_BUSY_REASON : undefined)
	const frameNames = $derived(movableFrameNames(frameSystem.data))
	const destinationOptions = $derived(referenceFrameNames(frameSystem.data))
	const startingFrame = $derived(
		componentName !== undefined && frameNames.includes(componentName)
			? componentName
			: frameNames[0]
	)
	const frameName = $derived(selectedFrame ?? startingFrame ?? '')
	const destination = $derived(selectedDestination ?? parentFrame(frameSystem.data, frameName))

	function refresh() {
		if (refreshReason !== undefined) return
		void frameSystem.refetch()
	}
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
				label="Component"
				bind:value={
					() => frameName,
					(value) => {
						selectedFrame = value
						// reset the destination to the newly selected frame's parent
						selectedDestination = undefined
					}
				}
				options={frameNames}
			/>
			<FrameSelect
				label="Destination frame"
				bind:value={
					() => destination,
					(value) => {
						selectedDestination = value
					}
				}
				options={destinationOptions}
			/>
			<div class="flex justify-end">
				<HeldBack reason={refreshReason}>
					{#snippet children(heldBack)}
						<button
							aria-label="Refresh frames"
							class="icon-button size-6"
							type="button"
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
