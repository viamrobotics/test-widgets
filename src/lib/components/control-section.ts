import type { SectionErrorReporter } from './Section/section-error-reporter'

export interface CollectedErrors extends SectionErrorReporter {
	readonly errors: Error[]
}
