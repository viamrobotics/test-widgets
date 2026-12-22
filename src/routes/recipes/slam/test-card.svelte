<script lang="ts">
	import { Slam, WidgetsProvider } from '@viamrobotics/test-widgets'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<WidgetsProvider>
	<div class="divide-light @container flex flex-col divide-y">
		<div
			aria-label="At a glance"
			role="group"
			class="p-2"
		>
			<Slam.GetPosition
				{partID}
				{resourceName}
			/>
		</div>
		<div class="p-2">
			<Slam.GetPointCloudMap
				{partID}
				{resourceName}
			/>
		</div>
		<div class="p-2">
			<Slam.GetInternalState
				{partID}
				{resourceName}
			/>
		</div>
		<div class="p-2">
			<Slam.GetProperties
				{partID}
				{resourceName}
			/>
		</div>
	</div>
</WidgetsProvider>
