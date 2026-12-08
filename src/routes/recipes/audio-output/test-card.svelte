<script lang="ts">
	import { AudioOutput, WidgetsProvider } from '@viamrobotics/test-widgets'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<WidgetsProvider>
	<div class="divide-light @container flex flex-col divide-y">
		<div
			aria-label="Mutators"
			class="divide-light grid grid-cols-1 divide-y *:p-2"
			role="group"
		>
			<AudioOutput.Play
				{partID}
				{resourceName}
			/>
			<AudioOutput.PlayStream
				{partID}
				{resourceName}
			/>
		</div>
		<div
			aria-label="Queries"
			class="divide-light grid grid-cols-1 divide-y *:p-2"
			role="group"
		>
			<AudioOutput.GetProperties
				{partID}
				{resourceName}
			/>
		</div>
	</div>
</WidgetsProvider>
