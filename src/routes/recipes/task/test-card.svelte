<script lang="ts">
	import { Task, WidgetsProvider } from '@viamrobotics/test-widgets'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<WidgetsProvider>
	<div class="@container">
		<div class="flex flex-col @2xl:flex-row-reverse">
			<div
				aria-label="At a glance"
				class="border-light flex flex-wrap items-start gap-2 border-b p-2 *:grow-0 @2xl:min-w-48 @2xl:shrink-0 @2xl:flex-col @2xl:flex-nowrap @2xl:items-stretch @2xl:border-b-0 @2xl:border-l"
				role="group"
			>
				<Task.Status
					{partID}
					{resourceName}
				/>
				<div class="ml-auto @2xl:order-first @2xl:ml-0">
					<Task.Stop
						{partID}
						{resourceName}
					/>
				</div>
			</div>

			<div class="divide-light @container flex min-w-0 grow flex-col divide-y">
				<div class="p-2">
					<Task.Run
						{partID}
						{resourceName}
					/>
				</div>

				<div class="p-2">
					<Task.GetTaskStatus
						{partID}
						{resourceName}
					/>
				</div>
			</div>
		</div>
	</div>
</WidgetsProvider>
