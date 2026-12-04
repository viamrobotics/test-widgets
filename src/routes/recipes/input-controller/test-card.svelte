<script lang="ts">
	import { InputController, WidgetsProvider } from '@viamrobotics/test-widgets'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<WidgetsProvider>
	<div class="divide-light @container mx-auto flex w-full max-w-4xl flex-col divide-y *:p-2">
		<InputController.TriggerEvent
			{partID}
			{resourceName}
		/>
		<InputController.GetEvents
			{partID}
			{resourceName}
		/>
	</div>
</WidgetsProvider>
