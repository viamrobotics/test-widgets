import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import Subject from '../BoardNameAddForm.svelte'

function renderSubject(onadd: (draft: string) => boolean) {
	render(Subject, { props: { label: 'Pin', placeholder: '11', addLabel: 'Add pin', onadd } })
}

function field() {
	return screen.getByRole('textbox', { name: 'Pin' })
}

describe('BoardNameAddForm', () => {
	it('hands the typed draft to onadd for a press of Add, and clears the field once it accepts', async () => {
		const onadd = vi.fn<(draft: string) => boolean>(() => true)
		renderSubject(onadd)

		await userEvent.type(field(), '11')
		await userEvent.click(screen.getByRole('button', { name: 'Add pin' }))

		expect(onadd.mock.calls, 'onadd calls').toEqual([['11']])
		expect(field(), 'field after an accepted add').toHaveValue('')
	})

	it('keeps the draft in the field when onadd rejects it', async () => {
		const onadd = vi.fn<(draft: string) => boolean>(() => false)
		renderSubject(onadd)

		await userEvent.type(field(), '11')
		await userEvent.click(screen.getByRole('button', { name: 'Add pin' }))

		expect(onadd.mock.calls, 'onadd calls').toEqual([['11']])
		expect(field(), 'field after a rejected add').toHaveValue('11')
	})

	it('adds on Enter in the field', async () => {
		const onadd = vi.fn<(draft: string) => boolean>(() => true)
		renderSubject(onadd)

		await userEvent.type(field(), '12{Enter}')

		expect(onadd.mock.calls).toEqual([['12']])
	})

	it('hands over an empty draft as it is, so the list decides what a blank means', async () => {
		const onadd = vi.fn<(draft: string) => boolean>(() => false)
		renderSubject(onadd)

		await userEvent.click(screen.getByRole('button', { name: 'Add pin' }))

		expect(onadd.mock.calls).toEqual([['']])
	})

	it('shows the placeholder it is given', () => {
		renderSubject(() => true)

		expect(field()).toHaveAttribute('placeholder', '11')
	})
})
