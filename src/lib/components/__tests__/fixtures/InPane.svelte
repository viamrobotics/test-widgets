<script
	lang="ts"
	module
>
	import type { Component } from 'svelte'

	/** The props every resource widget takes. */
	export interface ResourceProps {
		partID: string
		resourceName: string
	}

	/**
	 * Props of the pane fixture. `TExtra` is whatever the widget takes beside `partID` and
	 * `resourceName`. A spec binds it by annotating the fixture as
	 * `Component<InPaneProps<Extra>>`, because `render` reads a generic component's props at its
	 * constraint. The widget renders under one `WidgetsProvider`, as it does in a page.
	 */
	export interface InPaneProps<TExtra extends object = Record<never, never>> {
		widget: Component<ResourceProps & TExtra>
		/** Props the widget takes beside `partID` and `resourceName`. */
		widgetProps?: TExtra
		/** Pane width in px. Defaults to 320. */
		width?: number
		/** Defaults to `test-part`. */
		partID?: string
		/** Defaults to `test-resource`. */
		resourceName?: string
	}
</script>

<script
	lang="ts"
	generics="TExtra extends object = Record<never, never>"
>
	import '../../../../app.css'

	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query'
	import WidgetsProvider from '#lib/WidgetsProvider.svelte'

	const {
		widget: Widget,
		widgetProps: extraProps,
		width = 320,
		partID = 'test-part',
		resourceName = 'test-resource',
	}: InPaneProps<TExtra> = $props()

	const queryClient = new QueryClient()

	const widgetProps = $derived(Object.assign({ partID, resourceName }, extraProps))
</script>

<QueryClientProvider client={queryClient}>
	<div
		style:width="{width}px"
		data-testid="pane"
	>
		<WidgetsProvider>
			<Widget {...widgetProps} />
		</WidgetsProvider>
	</div>
</QueryClientProvider>
