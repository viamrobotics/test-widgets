<script lang="ts">
	import { InputController, WidgetsProvider } from '@viamrobotics/test-widgets'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<WidgetsProvider>
	<div class="divide-light @container mx-auto flex w-full max-w-4xl flex-col divide-y">
		<div class="divide-light grid grid-cols-1 divide-y *:p-2 @2xl:grid-cols-2 @2xl:divide-y-0">
			<InputController.WebGamepad
				{partID}
				{resourceName}
			/>
			<InputController.TriggerEvent
				{partID}
				{resourceName}
			/>
		</div>
		<div class="p-2">
			<InputController.GetEvents
				{partID}
				{resourceName}
			/>
		</div>
	</div>
</WidgetsProvider>
