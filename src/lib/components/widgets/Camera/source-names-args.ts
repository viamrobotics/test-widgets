export type SourceNamesArgs = [sourceNames: string[]]

// An empty argument list asks for every source.
export function sourceNamesArgs(selectedSource: string): SourceNamesArgs | [] {
	return selectedSource ? [[selectedSource]] : []
}
