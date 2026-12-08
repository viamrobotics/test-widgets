interface Cell {
	tag: string
	value: string
}

export interface Group {
	label: string
	unit: string
	cells: Cell[]
}
