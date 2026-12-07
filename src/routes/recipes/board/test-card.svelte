<script
	module
	lang="ts"
>
	const LAYER_GRID_CLASS =
		'grid grid-cols-1 border-t border-light *:p-2 @2xl:grid-cols-2 @4xl:grid-cols-3 *:min-w-0 *:*:grow *:border-b *:border-light @2xl:*:border-r @2xl:*:nth-[2n]:border-r-0 @4xl:*:nth-[2n]:border-r @4xl:*:nth-[3n]:border-r-0'
</script>

<script lang="ts">
	import { Board, WidgetsProvider } from '@viamrobotics/test-widgets'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<WidgetsProvider>
	<div class="@container mx-auto w-full max-w-4xl">
		<div
			aria-label="Mutators"
			class={LAYER_GRID_CLASS}
			role="group"
		>
			<div class="flex flex-col">
				<Board.SetGpio
					{partID}
					{resourceName}
				/>
			</div>
			<div class="flex flex-col">
				<Board.SetPwm
					{partID}
					{resourceName}
				/>
			</div>
			<div class="flex flex-col">
				<Board.SetPwmFrequency
					{partID}
					{resourceName}
				/>
			</div>
			<div class="flex flex-col">
				<Board.WriteAnalog
					{partID}
					{resourceName}
				/>
			</div>
			<div class="flex flex-col">
				<Board.SetPowerMode
					{partID}
					{resourceName}
				/>
			</div>
			<div
				class="hidden @2xl:block"
				aria-hidden="true"
			></div>
		</div>

		<div
			aria-label="Queries"
			class={LAYER_GRID_CLASS}
			role="group"
		>
			<div class="flex flex-col">
				<Board.GetGpio
					{partID}
					{resourceName}
				/>
			</div>
			<div class="flex flex-col">
				<Board.Pwm
					{partID}
					{resourceName}
				/>
			</div>
			<div class="flex flex-col">
				<Board.PwmFrequency
					{partID}
					{resourceName}
				/>
			</div>
			<div class="flex flex-col">
				<Board.ReadAnalogReader
					{partID}
					{resourceName}
				/>
			</div>
			<div class="flex flex-col">
				<Board.GetDigitalInterruptValue
					{partID}
					{resourceName}
				/>
			</div>
			<div class="flex flex-col">
				<Board.StreamTicks
					{partID}
					{resourceName}
				/>
			</div>
		</div>
	</div>
</WidgetsProvider>
