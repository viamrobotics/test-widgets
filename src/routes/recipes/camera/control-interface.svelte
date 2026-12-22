<script lang="ts">
	import { Camera, WidgetsProvider } from '@viamrobotics/test-widgets'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<WidgetsProvider>
	<div class="@container flex min-w-0 flex-col gap-2 p-2">
		<Camera.LiveFeed
			{partID}
			{resourceName}
		/>
		<Camera.GetProperties
			{partID}
			{resourceName}
		/>
	</div>
</WidgetsProvider>
