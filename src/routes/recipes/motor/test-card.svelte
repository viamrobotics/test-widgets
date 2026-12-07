<script lang="ts">
	import { Motor, WidgetsProvider } from '@viamrobotics/test-widgets'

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
			class="flex flex-wrap items-start justify-between gap-2 p-2"
			role="group"
		>
			<Motor.IsMoving
				{partID}
				{resourceName}
			/>
			<Motor.Stop
				{partID}
				{resourceName}
			/>
		</div>

		<div class="p-2">
			<Motor.QuickMove
				{partID}
				{resourceName}
			/>
		</div>
		<div class="p-2">
			<Motor.SetPower
				{partID}
				{resourceName}
			/>
		</div>
		<div
			class="divide-light grid grid-cols-1 divide-y *:p-2 @2xl:grid-cols-2 @2xl:divide-x @2xl:divide-y-0"
		>
			<Motor.SetRpm
				{partID}
				{resourceName}
			/>
			<Motor.GoFor
				{partID}
				{resourceName}
			/>
		</div>
		<div
			class="divide-light grid grid-cols-1 divide-y *:p-2 @2xl:grid-cols-2 @2xl:divide-x @2xl:divide-y-0"
		>
			<Motor.GoTo
				{partID}
				{resourceName}
			/>
			<Motor.ResetZeroPosition
				{partID}
				{resourceName}
			/>
		</div>

		<div
			class="divide-light grid grid-cols-1 divide-y *:p-2 @2xl:grid-cols-2 @2xl:divide-x @2xl:divide-y-0"
		>
			<Motor.IsPowered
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
</WidgetsProvider>
