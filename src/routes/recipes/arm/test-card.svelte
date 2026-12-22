<script lang="ts">
	import { Arm, WidgetsProvider } from '@viamrobotics/test-widgets'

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
				class="border-light flex flex-wrap items-start gap-2 border-b p-2 *:grow-0 @2xl:min-w-30 @2xl:shrink-0 @2xl:flex-col @2xl:flex-nowrap @2xl:items-stretch @2xl:border-b-0 @2xl:border-l"
				role="group"
			>
				<!-- First, so Stop is the first control a keyboard or screen reader reaches. -->
				<div class="order-last ml-auto @2xl:order-none @2xl:ml-0">
					<Arm.Stop
						{partID}
						{resourceName}
					/>
				</div>
				<Arm.IsMoving
					{partID}
					{resourceName}
				/>
			</div>

			<div class="divide-light @container flex min-w-0 grow flex-col divide-y">
				<div class="p-2">
					<Arm.ManualMode
						{partID}
						{resourceName}
					/>
				</div>
				<div
					class="divide-light grid grid-cols-1 divide-y *:p-2 @2xl:grid-cols-2 @2xl:divide-x @2xl:divide-y-0"
				>
					<Arm.MoveToJointPositions
						{partID}
						{resourceName}
					/>
					<Arm.MoveToPosition
						{partID}
						{resourceName}
					/>
				</div>

				<div
					class="divide-light grid grid-cols-1 divide-y *:p-2 @2xl:grid-cols-2 @2xl:divide-x @2xl:divide-y-0"
				>
					<Arm.GetJointPositions
						{partID}
						{resourceName}
					/>
					<Arm.GetEndPosition
						{partID}
						{resourceName}
					/>
				</div>
				<div class="p-2">
					<Arm.GetProperties
						{partID}
						{resourceName}
					/>
				</div>
			</div>
		</div>
	</div>
</WidgetsProvider>
