<script lang="ts">
	import { Camera, WidgetsProvider } from '@viamrobotics/test-widgets'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<WidgetsProvider>
	<div class="divide-light @container flex flex-col divide-y *:p-2">
		<Camera.GetImages
			{partID}
			{resourceName}
		/>
		<Camera.GetPointCloud
			{partID}
			{resourceName}
		/>
		<Camera.GetProperties
			{partID}
			{resourceName}
		/>
	</div>
</WidgetsProvider>
