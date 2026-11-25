import '../../../app.css'

import { render, screen } from '@testing-library/svelte'
import { createRawSnippet } from 'svelte'
import { describe, expect, it } from 'vitest'

import Subject from '../ReadoutRow.svelte'
import ReadoutGridHost from './__fixtures__/ReadoutGridHost.svelte'

const rowText = (name: string) =>
	screen.getByRole('group', { name }).textContent.replaceAll(/\s+/gu, ' ').trim()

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

		const lefts = ['Rate', 'Internal state file type'].map(
			(name) => screen.getByRole('group', { name }).getBoundingClientRect().left
		)

		expect(lefts[0], 'the short label waits for the long one').toBe(lefts[1])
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
