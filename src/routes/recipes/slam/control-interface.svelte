<script lang="ts">
	import { Slam, WidgetsProvider } from '@viamrobotics/test-widgets'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<WidgetsProvider>
	<div class="divide-light flex min-w-0 flex-col divide-y *:p-2">
		<Slam.Map
			{partID}
			{resourceName}
		/>
		<Slam.MoveOnMap
			{partID}
			{resourceName}
		/>
	</div>
</WidgetsProvider>
