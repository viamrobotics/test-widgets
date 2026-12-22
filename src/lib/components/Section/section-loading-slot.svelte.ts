import { getContext, setContext, untrack } from 'svelte'
import { SvelteSet } from 'svelte/reactivity'

const SECTION_LOADING_SLOT_KEY = Symbol('section-loading-slot')

/** Passes a body's first load up to the section's heading, which draws the loading bar under itself. */
export interface SectionLoadingSlot {
	/** True while the section draws a heading. A body with none above it draws its own bar. */
	readonly hasHeading: boolean
	/** True while any body in the section is on its first load. */
	readonly isLoading: boolean
	/** Marks a heading as drawn. Returns a function that removes it. */
	addHeading: () => () => void
	/** Adds a body whose first load the heading shows. Returns a function that removes it. */
	addBody: (readIsLoading: () => boolean) => () => void
}

export function provideSectionLoadingSlot() {
	const headings = new SvelteSet<symbol>()
	const bodies = new SvelteSet<() => boolean>()

	const isLoading = $derived([...bodies].some((readIsLoading) => readIsLoading()))

	setContext<SectionLoadingSlot>(SECTION_LOADING_SLOT_KEY, {
		get hasHeading() {
			return headings.size > 0
		},
		get isLoading() {
			return isLoading
		},
		addHeading: () => addTo(headings, Symbol('heading')),
		addBody: (readIsLoading) => addTo(bodies, readIsLoading),
	})
}

/** The enclosing section's slot, or undefined outside a section. */
export function useSectionLoadingSlot() {
	return getContext<SectionLoadingSlot | undefined>(SECTION_LOADING_SLOT_KEY)
}

// Untracked, because a part adds itself from an effect, which must not subscribe to the set it writes.
function addTo<Entry>(entries: SvelteSet<Entry>, entry: Entry) {
	untrack(() => entries.add(entry))
	return () => {
		entries.delete(entry)
	}
}
