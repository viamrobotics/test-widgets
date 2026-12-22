<script lang="ts">
	import { Button, WidgetsProvider } from '@viamrobotics/test-widgets'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<WidgetsProvider>
	<div class="@container p-2">
		<Button.Push
			{partID}
			{resourceName}
		/>
	</div>
</WidgetsProvider>
