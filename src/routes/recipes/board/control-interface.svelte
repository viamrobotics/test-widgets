<script lang="ts">
	import { Board, WidgetsProvider } from '@viamrobotics/test-widgets'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<WidgetsProvider>
	<div class="@container flex min-w-0 flex-col gap-2 p-2">
		<Board.Pin
			{partID}
			{resourceName}
		/>
		<Board.AnalogReader
			{partID}
			{resourceName}
			analogReaders={['a1']}
		/>
		<Board.WriteAnalog
			{partID}
			{resourceName}
		/>
		<Board.DigitalInterrupt
			{partID}
			{resourceName}
			digitalInterrupts={['d1']}
		/>
		<Board.PowerMode
			{partID}
			{resourceName}
		/>
	</div>
</WidgetsProvider>
