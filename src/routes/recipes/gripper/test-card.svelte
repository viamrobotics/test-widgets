<script lang="ts">
	import { Gripper, WidgetsProvider } from '@viamrobotics/test-widgets'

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
				class="border-light flex items-start gap-2 border-b p-2 *:grow-0 @2xl:min-w-52 @2xl:shrink-0 @2xl:flex-col @2xl:items-stretch @2xl:border-b-0 @2xl:border-l"
				role="group"
			>
				<!-- First, so Stop is the first control a keyboard or screen reader reaches. -->
				<div class="order-last ml-auto shrink-0 @2xl:order-none @2xl:ml-0">
					<Gripper.Stop
						{partID}
						{resourceName}
					/>
				</div>
				<div
					class="flex min-w-0 flex-wrap items-start gap-2 *:grow-0 @2xl:flex-col @2xl:flex-nowrap @2xl:items-stretch"
				>
					<Gripper.IsMoving
						{partID}
						{resourceName}
					/>
					<Gripper.IsHoldingSomething
						{partID}
						{resourceName}
					/>
				</div>
			</div>

			<div class="divide-light @container flex min-w-0 grow flex-col divide-y">
				<div
					class="divide-light grid grid-cols-1 divide-y *:p-2 @2xl:grid-cols-2 @2xl:divide-x @2xl:divide-y-0"
				>
					<Gripper.OpenGrab
						{partID}
						{resourceName}
					/>
					<Gripper.GoToInputs
						{partID}
						{resourceName}
					/>
				</div>
				<div
					class="divide-light grid grid-cols-1 divide-y *:p-2 @2xl:grid-cols-2 @2xl:divide-x @2xl:divide-y-0"
				>
					<Gripper.Open
						{partID}
						{resourceName}
					/>
					<Gripper.Grab
						{partID}
						{resourceName}
					/>
				</div>

				<!-- A gripper without percent open renders no PercentOpen, and a row with no element child is hidden. -->
				<div class="p-2 [&:not(:has(>*))]:hidden">
					<Gripper.PercentOpen
						{partID}
						{resourceName}
					/>
				</div>
				<div
					class="divide-light grid grid-cols-1 divide-y *:p-2 @2xl:grid-cols-2 @2xl:divide-x @2xl:divide-y-0"
				>
					<Gripper.SetPercentOpen
						{partID}
						{resourceName}
					/>
					<Gripper.GetPercentOpen
						{partID}
						{resourceName}
					/>
				</div>

				<div class="p-2">
					<Gripper.GetCurrentInputs
						{partID}
						{resourceName}
					/>
				</div>
				<div class="p-2">
					<Gripper.GetProperties
						{partID}
						{resourceName}
					/>
				</div>
			</div>
		</div>
	</div>
</WidgetsProvider>
