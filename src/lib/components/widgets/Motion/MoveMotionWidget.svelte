<!--
@component
Moves a component of the machine to a pose in a destination frame, using `move`. The Component menu lists every movable frame in the frame system config, and the destination frame defaults to `world`, which it returns to when the component changes. The pose editor follows the component's current pose in the destination frame, read every 500 ms, and an edited field holds its value. Execute is held back while the last pose read failed. Refresh frames reads the frame system config again. It is the only mutation among the Motion widgets, so it shares no conflict group with another widget. It needs a machine with a frame system config. It takes `componentName`, the frame the Component menu starts on, which defaults to the first movable frame.
-->
<script lang="ts">
	import { createRobotQuery, useRobotClient } from '@viamrobotics/svelte-sdk'
	import ConnectionStatus from '#lib/components/ConnectionStatus.svelte'
	import RefreshButton from '#lib/components/RefreshButton.svelte'

	import { movableFrameNames, referenceFrameNames, WORLD_FRAME } from './frame-system-config'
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
	let destination = $state<string>(WORLD_FRAME)

	const frameNames = $derived(movableFrameNames(frameSystem.data))
	const destinationOptions = $derived(referenceFrameNames(frameSystem.data))
	const startingFrame = $derived(
		componentName !== undefined && frameNames.includes(componentName)
			? componentName
			: frameNames[0]
	)
	const frameName = $derived(selectedFrame ?? startingFrame ?? '')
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
			{#snippet actions()}
				<RefreshButton
					label="Refresh frames"
					queries={[frameSystem]}
				/>
			{/snippet}
			<FrameSelect
				label="Component"
				bind:value={
					() => frameName,
					(value) => {
						selectedFrame = value
						destination = WORLD_FRAME
					}
				}
				options={frameNames}
			/>
			<FrameSelect
				label="Destination frame"
				bind:value={destination}
				options={destinationOptions}
			/>
		</MoveForm>
	{/snippet}
</ConnectionStatus>
