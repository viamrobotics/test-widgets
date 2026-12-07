import type { PaneNode } from '@viamrobotics/prime-panes'

/** A pane node whose data is its id. */
export function pane(id: string): PaneNode<string> {
	return { type: 'pane', id, data: id }
}
