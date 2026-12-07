import type { Snippet } from 'svelte'

export interface ControlFailure {
	failure: Error
	reset: () => void
}

export type ControlFailureSnippet = Snippet<[ControlFailure]>
