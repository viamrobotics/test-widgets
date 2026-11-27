<script lang="ts">
	import { AudioInput, WidgetsProvider } from '@viamrobotics/test-widgets'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<WidgetsProvider>
	<div class="divide-light @container flex min-w-0 flex-col divide-y *:p-2">
		<AudioInput.Listen
			{partID}
			{resourceName}
		/>
		<AudioInput.GetProperties
			{partID}
			{resourceName}
		/>
		<AudioInput.GetAudio
			{partID}
			{resourceName}
		/>
	</div>
</WidgetsProvider>
