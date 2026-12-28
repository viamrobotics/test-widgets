import '../../../app.css'

import { render, screen } from '@testing-library/svelte'
import { createRawSnippet } from 'svelte'
import { describe, expect, it } from 'vitest'

import Subject from '../ReadoutRow.svelte'
import ReadoutGridHost from './fixtures/ReadoutGridHost.svelte'
import { rowText } from './fixtures/row-text'

describe('ReadoutRow', () => {
	it('names the readout by its label and draws the unit after the value', () => {
		render(Subject, { props: { label: 'Sample rate', value: '48000', suffix: 'Hz' } })

		expect(rowText('Sample rate')).toBe('48000 Hz')
	})

	it('draws a dash and no unit while there is no value', () => {
		render(Subject, { props: { label: 'Sample rate', value: undefined, suffix: 'Hz' } })

		expect(rowText('Sample rate')).toBe('-')
	})

	it('draws a value alone when it has no unit', () => {
		render(Subject, { props: { label: 'Channels', value: '2' } })

		expect(rowText('Channels')).toBe('2')
	})

	it('draws its children after the readout, outside the readout group', () => {
		render(Subject, {
			props: {
				label: 'Channels',
				value: '2',
				children: createRawSnippet(() => ({ render: () => '<button>Copy</button>' })),
			},
		})

		const readout = screen.getByRole('group', { name: 'Channels' })
		const copy = screen.getByRole('button', { name: 'Copy' })
		expect(readout).not.toContainElement(copy)
		expect(readout.compareDocumentPosition(copy)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
	})

	it('starts its readout at the shared label column edge in a field grid', async () => {
		render(ReadoutGridHost)
		await document.fonts.ready

		const lefts = ['Rate', 'Internal state file type', 'Fix quality'].map(
			(name) => screen.getByRole('group', { name }).getBoundingClientRect().left
		)

		expect(lefts[0], 'the short label waits for the long one').toBe(lefts[1])
		expect(lefts[2], 'a hint stays in the label column').toBe(lefts[1])
	})

	it('describes its readout by a hint and offers the hint from a button', () => {
		const hint = '4 is a fixed solution'
		render(Subject, { props: { label: 'Fix quality', value: '4', hint } })

		expect(screen.getByRole('group', { name: 'Fix quality' })).toHaveAccessibleDescription(hint)
		expect(screen.getByRole('button', { name: 'About Fix quality' })).toBeVisible()
	})

	it('draws the hint button 8 px after the label without making the row taller', async () => {
		render(ReadoutGridHost)
		await document.fonts.ready

		const label = screen.getByText('Fix quality').getBoundingClientRect()
		const button = screen.getByRole('button', { name: 'About Fix quality' }).getBoundingClientRect()
		expect(button.left - label.right).toBeCloseTo(8)

		const [plain, hinted] = ['Rate', 'Fix quality'].map(
			(name) =>
				screen.getByRole('group', { name }).closest('.field-row')?.getBoundingClientRect().height
		)
		expect(hinted).toBe(plain)
	})

	it('cuts a long hinted label short rather than push the button over the readout', async () => {
		render(ReadoutGridHost, {
			props: { hintedLabel: 'Horizontal dilution of precision of the fix' },
		})
		await document.fonts.ready

		const name = 'Horizontal dilution of precision of the fix'
		const label = screen.getByText(name)
		const button = screen.getByRole('button', { name: `About ${name}` }).getBoundingClientRect()
		const readout = screen.getByRole('group', { name }).getBoundingClientRect()
		expect(label.scrollWidth, 'the label is cut short').toBeGreaterThan(label.clientWidth)
		expect(button.right, 'the button ends before the readout').toBeLessThanOrEqual(readout.left)
	})

	it('has no description and no button without a hint', () => {
		render(Subject, { props: { label: 'Channels', value: '2' } })

		expect(screen.getByRole('group', { name: 'Channels' })).not.toHaveAttribute('aria-describedby')
		expect(screen.queryByRole('button')).not.toBeInTheDocument()
	})

	it('keeps its children on its own row in a field grid', async () => {
		render(ReadoutGridHost)
		await document.fonts.ready

		const readout = screen
			.getByRole('group', { name: 'Internal state file type' })
			.getBoundingClientRect()

		const copy = screen.getByRole('button', { name: 'Copy' }).getBoundingClientRect()

		expect(copy.left, 'the copy button follows the readout').toBeGreaterThanOrEqual(readout.right)
		expect(copy.top, 'the copy button sits on the readout row').toBeLessThan(readout.bottom)
	})
})
