/** The playground's two views of a machine: one resource's recipe card, or its widgets in panes. */
export type PlaygroundView = 'card' | 'panes'

export const isPlaygroundView = (value: string): value is PlaygroundView =>
	value === 'card' || value === 'panes'

/** The view a `view` search param names. Anything but `panes` is the card view. */
export const readPlaygroundView = (param: string | null): PlaygroundView =>
	param === 'panes' ? 'panes' : 'card'
