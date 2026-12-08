import type { SectionMutation, SectionQuery } from './Section/useSectionErrors.svelte'

/**
 * What the section reads or writes. At least one list is required, so every section's errors
 * reach its indicator. Query errors are distinct per query, mutation errors per mutation.
 */
export type Sources =
	| { queries: SectionQuery[]; mutations?: SectionMutation[] }
	| { mutations: SectionMutation[]; queries?: SectionQuery[] }
