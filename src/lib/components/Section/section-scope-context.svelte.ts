import type { ResourceTriplet } from '#lib/resource-triplet.js'

import { apiDocsHref } from '#lib/api-docs-href.js'
import { getContext, setContext } from 'svelte'
import { SvelteSet } from 'svelte/reactivity'

import type { SectionErrorReporter } from './section-error-reporter'

import { provideSectionErrorReporter } from './section-error-reporter'
import {
	dedupeErrors,
	type SectionMutation,
	type SectionQuery,
	useSectionErrors,
} from './useSectionErrors.svelte'

const SECTION_SCOPE_KEY = Symbol('section-scope')

const SECTION_HOST_SCOPE_KEY = Symbol('section-host-scope')

/** What one contributor, the scope's own props or a section inside it, tells the scope. */
export interface SectionScopeSources {
	/** RDK method name in PascalCase. */
	method?: string
	/** Names a control that calls no single method, such as "Quick move", where `method` would. */
	title?: string
	api?: ResourceTriplet
	/** Overrides the docs URL built from `api` and `method`. */
	docsHref?: string
	queries?: SectionQuery[]
	mutations?: SectionMutation[]
	/** Errors a contributor collects itself, such as a control's `useSectionErrors` result. */
	errors?: Error[]
	/** The first load of a contributor that tracks its own, such as a control's `Section.Body`. */
	isLoading?: boolean
}

/** What the parts inside a `Section.Scope` read: the method, its docs, the errors, the first load. */
export interface SectionScope extends SectionErrorReporter {
	readonly method: string | undefined
	readonly title: string | undefined
	readonly api: ResourceTriplet | undefined
	readonly docsHref: string | undefined
	/** Distinct errors across every query, mutation, and reported error in the scope. */
	readonly errors: Error[]
	/** True on the first load only: a query is loading and no error is held. */
	readonly isLoading: boolean
	/**
	 * Adds a section's method, queries, and mutations to the scope. The scope's own props win
	 * over a registered method, API, or docs URL. Returns a function that removes it.
	 */
	register: (readSources: () => SectionScopeSources) => () => void
}

export function createSectionScope(getOwn: () => SectionScopeSources): SectionScope {
	const registered = new SvelteSet<() => SectionScopeSources>()

	const contributors = $derived([getOwn(), ...[...registered].map((readSources) => readSources())])

	const sectionErrors = useSectionErrors(() => ({
		queries: contributors.flatMap((sources) => sources.queries ?? []),
		mutations: contributors.flatMap((sources) => sources.mutations ?? []),
	}))

	const errors = $derived(
		dedupeErrors([
			...sectionErrors.errors,
			...contributors.flatMap((sources) => sources.errors ?? []),
		])
	)

	const isLoading = $derived(
		sectionErrors.isLoading || contributors.some((sources) => sources.isLoading)
	)

	const method = $derived(contributors.find((sources) => sources.method)?.method)
	const title = $derived(contributors.find((sources) => sources.title)?.title)
	const api = $derived(contributors.find((sources) => sources.api)?.api)
	const docsHref = $derived.by(() => {
		const explicit = contributors.find((sources) => sources.docsHref)?.docsHref
		if (explicit) return explicit
		return api && method ? methodDocsHref(api, method) : undefined
	})

	return {
		get method() {
			return method
		},
		get title() {
			return title
		},
		get api() {
			return api
		},
		get docsHref() {
			return docsHref
		},
		get errors() {
			return errors
		},
		get isLoading() {
			return errors.length === 0 && isLoading
		},
		report: sectionErrors.report,
		register(readSources) {
			registered.add(readSources)
			return () => {
				registered.delete(readSources)
			}
		},
	}
}

/**
 * Makes `scope` the nearest scope for the parts below. A `Section.Error` below reports into it
 * unless a `Section` in between collects errors itself.
 */
export function provideSectionScope(scope: SectionScope) {
	setContext(SECTION_SCOPE_KEY, scope)
	provideSectionErrorReporter(() => scope)
	return scope
}

/** The nearest `Section.Scope`, or undefined outside one. */
export function useSectionScope() {
	return getContext<SectionScope | undefined>(SECTION_SCOPE_KEY)
}

/** Provides `scope` as a host's scope, the one an `ApiSection` below lifts its heading into. */
export function provideSectionHostScope(scope: SectionScope) {
	setContext(SECTION_HOST_SCOPE_KEY, scope)
	return provideSectionScope(scope)
}

/**
 * The host scope above, for an `ApiSection` to lift its heading into. Hides it from everything
 * below, so a section nested in this one keeps its own heading row.
 */
export function claimSectionHostScope() {
	const host = getContext<SectionScope | undefined>(SECTION_HOST_SCOPE_KEY)
	setContext(SECTION_HOST_SCOPE_KEY, undefined)
	return host
}

// Method names are the camelCase form of the PascalCase heading (GetPosition → getPosition).
function methodDocsHref(api: ResourceTriplet, method: string) {
	return apiDocsHref(api, method.charAt(0).toLowerCase() + method.slice(1))
}
