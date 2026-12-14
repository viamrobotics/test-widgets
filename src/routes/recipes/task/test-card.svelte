<script lang="ts">
	import { Task, WidgetsProvider } from '@viamrobotics/test-widgets'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<WidgetsProvider>
	<div class="@container mx-auto w-full max-w-2xl">
		<div class="divide-light flex flex-col divide-y">
			<div
				aria-label="At a glance"
				class="flex flex-wrap items-start justify-between gap-2 p-2"
				role="group"
			>
				<Task.GetTaskStatus
					{partID}
					{resourceName}
				/>
			</div>

			<div
				class="divide-light grid min-w-0 grid-cols-1 divide-y *:p-2 @2xl:grid-cols-2 @2xl:divide-x @2xl:divide-y-0"
			>
				<Task.Run
					{partID}
					{resourceName}
				/>
				<Task.Stop
					{partID}
					{resourceName}
				/>
			</div>
		</div>
	</div>
</WidgetsProvider>
