<script lang="ts">
	import { AudioOutput, WidgetsProvider } from '@viamrobotics/test-widgets'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<WidgetsProvider>
	<div class="@container flex min-w-0 flex-col gap-2 p-2">
		<div class="grid min-w-0 grid-cols-1 gap-2 @2xl:grid-cols-2 @2xl:items-start">
			<AudioOutput.HoldToTalk
				{partID}
				{resourceName}
			/>
			<AudioOutput.PlayFile
				{partID}
				{resourceName}
			/>
		</div>

		<div class="grid min-w-0 grid-cols-1 gap-2 @2xl:grid-cols-2 @2xl:items-start">
			<AudioOutput.Play
				{partID}
				{resourceName}
			/>
			<AudioOutput.PlayStream
				{partID}
				{resourceName}
			/>
		</div>

		<AudioOutput.GetProperties
			{partID}
			{resourceName}
		/>
	</div>
</WidgetsProvider>
