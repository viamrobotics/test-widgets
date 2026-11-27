import { type LayoutNode, removePane } from '@viamrobotics/prime-panes'

import { layoutPanes } from './layout-panes'

/**
 * Removes every pane whose id is not in `livePaneIds`, each the way `removePane` removes it, so a
 * split left with one child collapses into it. Returns the same reference when no pane left.
 */
export const dropDepartedPanes = <TData>(
	layout: LayoutNode<TData> | undefined,
	livePaneIds: ReadonlySet<string>
): LayoutNode<TData> | undefined => {
	let remaining = layout
	for (const { pane } of layoutPanes(layout)) {
		if (!livePaneIds.has(pane.id)) remaining = removePane(remaining, pane.id)
	}
	return remaining
}
