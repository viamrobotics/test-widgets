<script lang="ts">
	import { Switch, WidgetsProvider } from '@viamrobotics/test-widgets'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<WidgetsProvider>
	<div class="@container flex min-w-0 flex-col gap-2 p-2">
		<Switch.GetPosition
			{partID}
			{resourceName}
		/>
		<Switch.SetPosition
			{partID}
			{resourceName}
		/>
	</div>
</WidgetsProvider>
