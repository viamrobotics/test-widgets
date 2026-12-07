import type { Component } from 'svelte'

import { render, screen } from '@testing-library/svelte'

import type { InPaneProps } from './InPane.svelte'

import InPane from './InPane.svelte'

type RenderInPaneOptions<TExtra extends object> = Omit<
	InPaneProps<TExtra>,
	'widget' | 'widgetProps'
> & {
	props?: TExtra
}

export async function renderInPane<TExtra extends object = Record<never, never>>(
	widget: InPaneProps<TExtra>['widget'],
	options: RenderInPaneOptions<TExtra> = {}
) {
	const Pane: Component<InPaneProps<TExtra>> = InPane
	const { props: widgetProps, ...paneOptions } = options
	const result = render(Pane, { props: { ...paneOptions, widgetProps, widget } })
	function rerenderWidget(nextProps: TExtra) {
		return result.rerender({ widgetProps: nextProps })
	}

	await document.fonts.ready
	const pane = screen.getByTestId('pane')
	const root = pane.firstElementChild
	if (!(root instanceof HTMLElement)) throw new Error('The widget rendered no root element')
	return { ...result, pane, root, rerenderWidget }
}
