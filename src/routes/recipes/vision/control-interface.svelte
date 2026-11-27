<script lang="ts">
	import { Vision, WidgetsProvider } from '@viamrobotics/test-widgets'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<WidgetsProvider>
	<div class="@container flex min-w-0 flex-col gap-2 p-2">
		<Vision.GetProperties
			{partID}
			{resourceName}
		/>

		<Vision.OverlayFeed
			{partID}
			{resourceName}
		/>

		<div class="grid min-w-0 grid-cols-1 gap-2 @2xl:grid-cols-2 @2xl:items-start">
			<Vision.GetDetectionsFromCamera
				{partID}
				{resourceName}
			/>
			<Vision.GetClassificationsFromCamera
				{partID}
				{resourceName}
			/>
		</div>

		<Vision.GetObjectPointClouds
			{partID}
			{resourceName}
		/>
	</div>
</WidgetsProvider>
