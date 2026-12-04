<script lang="ts">
	import { MLModel, WidgetsProvider } from '@viamrobotics/test-widgets'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<WidgetsProvider>
	<div class="divide-light @container flex flex-col divide-y *:p-2">
		<MLModel.Metadata
			{partID}
			{resourceName}
		/>
		<MLModel.Infer
			{partID}
			{resourceName}
		/>
	</div>
</WidgetsProvider>
