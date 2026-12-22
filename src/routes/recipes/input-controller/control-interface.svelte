<script lang="ts">
	import { InputController, WidgetsProvider } from '@viamrobotics/test-widgets'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<WidgetsProvider>
	<div class="@container flex min-w-0 flex-col gap-2 p-2">
		<div class="grid min-w-0 grid-cols-1 gap-2 @2xl:grid-cols-2 @2xl:items-start">
			<InputController.WebGamepad
				{partID}
				{resourceName}
			/>
			<InputController.TriggerEvent
				{partID}
				{resourceName}
			/>
		</div>
		<InputController.GetEvents
			{partID}
			{resourceName}
		/>
	</div>
</WidgetsProvider>
