<script lang="ts">
	import { Discovery, WidgetsProvider } from '@viamrobotics/test-widgets'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<WidgetsProvider>
	<div class="@container flex flex-col p-2">
		<Discovery.DiscoverResources
			{partID}
			{resourceName}
		/>
	</div>
</WidgetsProvider>
