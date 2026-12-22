<script lang="ts">
	import { Discovery, WidgetsProvider } from '@viamrobotics/test-widgets'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<WidgetsProvider>
	<div class="@container flex min-w-0 flex-col gap-2 p-2">
		<Discovery.ResourcePreview
			{partID}
			{resourceName}
		/>
	</div>
</WidgetsProvider>
