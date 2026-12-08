export interface MetadataRow {
	label: string
	/** `undefined` reads as a dash. */
	value: string | undefined
	doesWrap?: boolean
}
