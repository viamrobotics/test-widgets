import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { createRawSnippet, tick } from 'svelte'
import { describe, expect, it } from 'vitest'

import {
	createDetectionContext,
	type Detection,
	DETECTIONS_CONTEXT_KEY,
	type DetectionsContext,
} from '../context.svelte.ts'
import Subject from '../DetectionRow.svelte'
import { detection } from './__fixtures__/detections.ts'

const label = createRawSnippet(() => ({ render: () => '<span>Wagyu</span>' }))

const renderRow = () => {
	const context: DetectionsContext = createDetectionContext(() => [detection])
	const [row] = context.current
	if (row === undefined) throw new Error('the context made no detection')
	render(Subject, {
		context: new Map([[DETECTIONS_CONTEXT_KEY, context]]),
		props: { detection: row satisfies Detection, label },
	})
	return { context, row }
}

describe('<DetectionRow>', () => {
	it('names the button by its label and its confidence as a whole percent', () => {
		renderRow()

		expect(screen.getByRole('button', { name: 'Wagyu 50%' })).toBeInTheDocument()
	})

	it('selects its detection on click and clears the selection on a second click', async () => {
		const { context, row } = renderRow()
		const button = screen.getByRole('button', { name: 'Wagyu 50%' })
		expect(button, 'before a click').toHaveAttribute('aria-pressed', 'false')

		await userEvent.click(button)

		expect(context.selected, 'selected after the first click').toBe(row.id)
		expect(button, 'after the first click').toHaveAttribute('aria-pressed', 'true')

		await userEvent.click(button)

		expect(context.selected, 'selected after the second click').toBeNull()
		expect(button, 'after the second click').toHaveAttribute('aria-pressed', 'false')
	})

	it('adds its detection to hovered while the pointer is over it', async () => {
		const { context, row } = renderRow()
		const button = screen.getByRole('button', { name: 'Wagyu 50%' })

		await userEvent.hover(button)

		expect([...context.hovered], 'hovered over the row').toEqual([row.id])

		await userEvent.unhover(button)

		expect([...context.hovered], 'hovered after leaving').toEqual([])
	})

	it('reads as pressed when the context selects its detection from outside', async () => {
		const { context, row } = renderRow()

		context.selected = row.id
		await tick()

		expect(screen.getByRole('button', { name: 'Wagyu 50%' })).toHaveAttribute(
			'aria-pressed',
			'true'
		)
	})
})
