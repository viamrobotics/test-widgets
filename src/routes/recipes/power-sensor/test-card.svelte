<script lang="ts">
	import { PowerSensor, WidgetsProvider } from '@viamrobotics/test-widgets'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<WidgetsProvider>
	<div class="divide-light @container flex flex-col divide-y">
		<div
			class="*:border-light grid grid-cols-1 overflow-clip *:-mr-px *:-mb-px *:border-r *:border-b *:p-2 @2xl:grid-cols-2 @4xl:grid-cols-4"
		>
			<PowerSensor.GetVoltage
				{partID}
				{resourceName}
			/>
			<PowerSensor.GetCurrent
				{partID}
				{resourceName}
			/>
			<PowerSensor.GetPower
				{partID}
				{resourceName}
			/>
			<PowerSensor.GetBatteryPercent
				{partID}
				{resourceName}
			/>
		</div>
		<div class="p-2">
			<PowerSensor.GetReadings
				{partID}
				{resourceName}
			/>
		</div>
	</div>
</WidgetsProvider>
