/** The playground's two views of a machine: one resource's recipe card, or its widgets in panes. */
export type PlaygroundView = 'card' | 'panes'

export function isPlaygroundView(value: string): value is PlaygroundView {
	return value === 'card' || value === 'panes'
}

/** The view a `view` search param names. Anything but `panes` is the card view. */
export function readPlaygroundView(param: string | null): PlaygroundView {
	return param === 'panes' ? 'panes' : 'card'
}
