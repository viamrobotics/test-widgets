<script lang="ts">
	import type { ResourceWidget } from '#lib/resource-widget-types.js'

	import WidgetsProvider from '#lib/WidgetsProvider.svelte'

	import type { WidgetProps, WidgetWithProps } from './in-widgets-provider'

	interface Props {
		/**
		 * The widget under test. Each widget in an array renders below the one provider. A
		 * `{ component, props }` entry names its own resource, so one provider can hold two.
		 */
		component: ResourceWidget | (ResourceWidget | WidgetWithProps)[]
		props: WidgetProps
	}

	const { component, props }: Props = $props()

	function withProps(entry: ResourceWidget | WidgetWithProps): WidgetWithProps {
		return typeof entry === 'function' ? { component: entry, props } : entry
	}

	const widgets = $derived(
		(Array.isArray(component) ? component : [component]).map((entry) => withProps(entry))
	)
</script>

<WidgetsProvider>
	{#each widgets as { component: Widget, props: widgetProps }, index (index)}
		<Widget {...widgetProps} />
	{/each}
</WidgetsProvider>
