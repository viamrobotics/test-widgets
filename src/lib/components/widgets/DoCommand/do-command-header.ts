import type { Snippet } from 'svelte'

export interface DoCommandHeaderState {
	input: string
	setInput: (value: string) => void
}

export type DoCommandHeaderSnippet = Snippet<[DoCommandHeaderState]>
