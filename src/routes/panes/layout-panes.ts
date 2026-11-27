import type { LayoutNode, PaneNode } from '@viamrobotics/prime-panes'

/** One pane of a layout, and whether it is on show: not a hidden tab of a stack. */
export interface LayoutPane<TData> {
	pane: PaneNode<TData>
	isShown: boolean
}

/**
 * Every pane of the layout in tree order: a split's first child before its second, a float's base
 * before its windows. A stack shows its active pane, or its first when `activeId` names none.
 */
export const layoutPanes = <TData>(node: LayoutNode<TData> | undefined): LayoutPane<TData>[] => {
	if (!node) return []

	switch (node.type) {
		case 'pane': {
			return [{ pane: node, isShown: true }]
		}
		case 'stack': {
			const shownId = node.panes.some(({ id }) => id === node.activeId)
				? node.activeId
				: node.panes.at(0)?.id
			return node.panes.map((pane) => ({ pane, isShown: pane.id === shownId }))
		}
		case 'split': {
			return [...layoutPanes(node.first), ...layoutPanes(node.second)]
		}
		case 'float': {
			return [
				...layoutPanes(node.base),
				...node.floats.flatMap((entry) => layoutPanes(entry.content)),
			]
		}
	}
}
