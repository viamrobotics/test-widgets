<script lang="ts">
	import WidgetsProvider from '#lib/WidgetsProvider.svelte'

	import type { MotorWidget } from './beside-holder'

	interface Props {
		/** A widget that stays on `motor-a` and holds its motion group. */
		holder: MotorWidget
		/** The widget under test. It follows `resourceName`. */
		widget: MotorWidget
		resourceName: string
	}

	const { holder: Holder, widget: Widget, resourceName }: Props = $props()
</script>

<WidgetsProvider>
	<Holder
		partID="test-part"
		resourceName="motor-a"
	/>
	<Widget
		partID="test-part"
		{resourceName}
	/>
</WidgetsProvider>
