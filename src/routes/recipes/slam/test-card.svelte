<script lang="ts">
	import { Slam, WidgetsProvider } from '@viamrobotics/test-widgets'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<WidgetsProvider>
	<div class="divide-light flex flex-col divide-y *:p-2">
		<Slam.GetPosition
			{partID}
			{resourceName}
		/>
		<Slam.GetPointCloudMap
			{partID}
			{resourceName}
		/>
		<Slam.GetInternalState
			{partID}
			{resourceName}
		/>
		<Slam.GetProperties
			{partID}
			{resourceName}
		/>
	</div>
</WidgetsProvider>
