<script lang="ts">
	import { ChatModel, WidgetsProvider } from '@viamrobotics/test-widgets'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<WidgetsProvider>
	<div class="divide-light @container flex flex-col divide-y *:p-2">
		<ChatModel.Chat
			{partID}
			{resourceName}
		/>
		<ChatModel.ListModels
			{partID}
			{resourceName}
		/>
		<ChatModel.Adapters
			{partID}
			{resourceName}
		/>
	</div>
</WidgetsProvider>
