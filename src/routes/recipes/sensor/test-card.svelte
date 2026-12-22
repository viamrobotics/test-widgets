<script lang="ts">
	import { Sensor, WidgetsProvider } from '@viamrobotics/test-widgets'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<WidgetsProvider>
	<div class="@container p-2">
		<Sensor.GetReadings
			{partID}
			{resourceName}
		/>
	</div>
</WidgetsProvider>
