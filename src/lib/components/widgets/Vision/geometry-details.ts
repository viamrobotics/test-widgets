interface Cell {
	tag: string
	value: string | undefined
}

export interface Group {
	label: string
	cells: Cell[]
}
