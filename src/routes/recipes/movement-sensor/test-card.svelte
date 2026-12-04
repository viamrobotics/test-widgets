<script lang="ts">
	import { MovementSensor, WidgetsProvider } from '@viamrobotics/test-widgets'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<WidgetsProvider>
	<div class="divide-light @container flex flex-col divide-y">
		<div
			class="divide-light grid grid-cols-1 divide-y *:p-2 @2xl:grid-cols-2 @2xl:divide-x @2xl:divide-y-0"
		>
			<MovementSensor.GetPosition
				{partID}
				{resourceName}
			/>
			<MovementSensor.GetOrientation
				{partID}
				{resourceName}
			/>
		</div>
		<div
			class="divide-light grid grid-cols-1 divide-y *:p-2 @2xl:grid-cols-2 @2xl:divide-x @2xl:divide-y-0"
		>
			<MovementSensor.GetCompassHeading
				{partID}
				{resourceName}
			/>
			<MovementSensor.GetAccuracy
				{partID}
				{resourceName}
			/>
		</div>
		<div
			class="divide-light grid grid-cols-1 divide-y *:p-2 @2xl:grid-cols-3 @2xl:divide-x @2xl:divide-y-0"
		>
			<MovementSensor.GetLinearVelocity
				{partID}
				{resourceName}
			/>
			<MovementSensor.GetAngularVelocity
				{partID}
				{resourceName}
			/>
			<MovementSensor.GetLinearAcceleration
				{partID}
				{resourceName}
			/>
		</div>
		<div class="p-2">
			<MovementSensor.GetProperties
				{partID}
				{resourceName}
			/>
		</div>
		<div class="p-2">
			<MovementSensor.GetReadings
				{partID}
				{resourceName}
			/>
		</div>
	</div>
</WidgetsProvider>
