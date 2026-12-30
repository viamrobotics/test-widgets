<script lang="ts">
	import { Motor, WidgetsProvider } from '@viamrobotics/test-widgets'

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
				class="border-light flex items-start gap-2 border-b p-2 *:grow-0 @2xl:min-w-36 @2xl:shrink-0 @2xl:flex-col @2xl:items-stretch @2xl:border-b-0 @2xl:border-l"
				role="group"
			>
				<!-- First, so Stop is the first control a keyboard or screen reader reaches. -->
				<div class="order-last ml-auto shrink-0 @2xl:order-none @2xl:ml-0">
					<Motor.Stop
						{partID}
						{resourceName}
					/>
				</div>
				<div
					class="flex min-w-0 flex-wrap items-start gap-2 *:grow-0 @2xl:flex-col @2xl:flex-nowrap @2xl:items-stretch"
				>
					<Motor.IsMoving
						{partID}
						{resourceName}
					/>
					<Motor.IsPowered
						{partID}
						{resourceName}
					/>
				</div>
			</div>

			<div class="divide-light @container flex min-w-0 grow flex-col divide-y">
				<div class="p-2">
					<Motor.QuickMove
						{partID}
						{resourceName}
					/>
				</div>
				<div
					class="divide-light grid grid-cols-1 divide-y *:p-2 @2xl:grid-cols-2 @2xl:divide-x @2xl:divide-y-0"
				>
					<Motor.SetPower
						{partID}
						{resourceName}
					/>
					<Motor.SetRpm
						{partID}
						{resourceName}
					/>
				</div>
				<div
					class="divide-light grid grid-cols-1 divide-y *:p-2 @2xl:grid-cols-2 @2xl:divide-x @2xl:divide-y-0"
				>
					<Motor.GoFor
						{partID}
						{resourceName}
					/>
					<Motor.GoTo
						{partID}
						{resourceName}
					/>
				</div>
				<div
					class="divide-light grid grid-cols-1 divide-y *:p-2 @2xl:grid-cols-2 @2xl:divide-x @2xl:divide-y-0"
				>
					<Motor.ResetZeroPosition
						{partID}
						{resourceName}
					/>
					<Motor.GetPosition
						{partID}
						{resourceName}
					/>
				</div>
				<div class="p-2">
					<Motor.GetProperties
						{partID}
						{resourceName}
					/>
				</div>
			</div>
		</div>
	</div>
</WidgetsProvider>
