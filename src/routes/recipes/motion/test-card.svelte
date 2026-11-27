<script lang="ts">
	import { Motion, WidgetsProvider } from '@viamrobotics/test-widgets'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<WidgetsProvider>
	<div class="@container flex flex-col p-2">
		<Motion.Move
			{partID}
			{resourceName}
		/>
	</div>
</WidgetsProvider>
