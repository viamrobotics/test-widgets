<script lang="ts">
	import { Board, WidgetsProvider } from '@viamrobotics/test-widgets'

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
			<Board.SetGpio
				{partID}
				{resourceName}
			/>
			<Board.GetGpio
				{partID}
				{resourceName}
			/>
		</div>
		<div
			class="divide-light grid grid-cols-1 divide-y *:p-2 @2xl:grid-cols-2 @2xl:divide-x @2xl:divide-y-0"
		>
			<Board.SetPwm
				{partID}
				{resourceName}
			/>
			<Board.Pwm
				{partID}
				{resourceName}
			/>
		</div>
		<div
			class="divide-light grid grid-cols-1 divide-y *:p-2 @2xl:grid-cols-2 @2xl:divide-x @2xl:divide-y-0"
		>
			<Board.SetPwmFrequency
				{partID}
				{resourceName}
			/>
			<Board.PwmFrequency
				{partID}
				{resourceName}
			/>
		</div>
		<div
			class="divide-light grid grid-cols-1 divide-y *:p-2 @2xl:grid-cols-2 @2xl:divide-x @2xl:divide-y-0"
		>
			<Board.WriteAnalog
				{partID}
				{resourceName}
			/>
			<Board.ReadAnalogReader
				{partID}
				{resourceName}
			/>
		</div>
		<div class="p-2">
			<Board.SetPowerMode
				{partID}
				{resourceName}
			/>
		</div>
		<div
			class="divide-light grid grid-cols-1 divide-y *:p-2 @2xl:grid-cols-2 @2xl:divide-x @2xl:divide-y-0"
		>
			<Board.GetDigitalInterruptValue
				{partID}
				{resourceName}
			/>
			<Board.StreamTicks
				{partID}
				{resourceName}
			/>
		</div>
	</div>
</WidgetsProvider>
