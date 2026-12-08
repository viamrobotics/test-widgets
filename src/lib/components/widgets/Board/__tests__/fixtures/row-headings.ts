import { screen } from '@testing-library/svelte'

/** The trimmed text of every level 4 heading, one per row. */
export function rowHeadings() {
	return screen
		.queryAllByRole('heading', { level: 4 })
		.map((heading) => heading.textContent?.trim())
}
