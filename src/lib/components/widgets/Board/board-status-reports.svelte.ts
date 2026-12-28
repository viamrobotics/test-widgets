import { untrack } from 'svelte'

/**
 * The status text a board control's named rows report, oldest first. `text` and `isFailure` are the
 * latest entry's, or an empty string and false when no row reports any.
 */
export function createBoardStatusReports() {
	let reports = $state<{ name: string; text: string; isFailure: boolean }[]>([])

	const text = $derived(reports.at(-1)?.text ?? '')
	const isFailure = $derived(reports.at(-1)?.isFailure ?? false)

	return {
		get text() {
			return text
		},
		get isFailure() {
			return isFailure
		},
		// An empty string drops that row's entry.
		report(name: string, rowText: string, isRowFailure: boolean) {
			// Rows report from effects, so this write must not subscribe the calling effect to `reports`.
			const others = untrack(() => reports).filter((entry) => entry.name !== name)
			reports =
				rowText === '' ? others : [...others, { name, text: rowText, isFailure: isRowFailure }]
		},
	}
}
