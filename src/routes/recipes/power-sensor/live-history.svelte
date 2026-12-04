<script lang="ts">
	import { PowerSensor, WidgetsProvider } from '@viamrobotics/test-widgets'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<WidgetsProvider>
	<div class="p-2">
		<PowerSensor.ReadingHistory
			{partID}
			{resourceName}
		/>
	</div>
</WidgetsProvider>
