<script lang="ts">
	import { MovementSensor, WidgetsProvider } from '@viamrobotics/test-widgets'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<WidgetsProvider>
	<div class="@container p-2">
		<MovementSensor.PositionMap
			{partID}
			{resourceName}
		/>
	</div>
</WidgetsProvider>
