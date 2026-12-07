import type { SectionErrorReporter } from '../../../Section/section-error-reporter'

/** A section error reporter that records what it is given, with a reader for the reported messages. */
export function recordingReporter() {
	const reported: (() => Error | null)[] = []
	const reporter: SectionErrorReporter = {
		report: (getError) => {
			reported.push(getError)
			return () => {}
		},
	}

	return { reporter, messages: () => reported.map((getError) => getError()?.message) }
}
