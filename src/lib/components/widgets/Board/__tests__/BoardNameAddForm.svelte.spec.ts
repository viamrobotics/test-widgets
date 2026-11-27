import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import Subject from '../BoardNameAddForm.svelte'

const renderSubject = (onAdd: (draft: string) => boolean) =>
	render(Subject, { props: { label: 'Pin', placeholder: '11', addLabel: 'Add pin', onAdd } })

const field = () => screen.getByRole('textbox', { name: 'Pin' })

describe('BoardNameAddForm', () => {
	it('hands the typed draft to onAdd for a press of Add, and clears the field once it accepts', async () => {
		const onAdd = vi.fn<(draft: string) => boolean>(() => true)
		renderSubject(onAdd)

		await userEvent.type(field(), '11')
		await userEvent.click(screen.getByRole('button', { name: 'Add pin' }))

		expect(onAdd.mock.calls, 'onAdd calls').toEqual([['11']])
		expect(field(), 'field after an accepted add').toHaveValue('')
	})

	it('keeps the draft in the field when onAdd rejects it', async () => {
		const onAdd = vi.fn<(draft: string) => boolean>(() => false)
		renderSubject(onAdd)

		await userEvent.type(field(), '11')
		await userEvent.click(screen.getByRole('button', { name: 'Add pin' }))

		expect(onAdd.mock.calls, 'onAdd calls').toEqual([['11']])
		expect(field(), 'field after a rejected add').toHaveValue('11')
	})

	it('adds on Enter in the field', async () => {
		const onAdd = vi.fn<(draft: string) => boolean>(() => true)
		renderSubject(onAdd)

		await userEvent.type(field(), '12{Enter}')

		expect(onAdd.mock.calls).toEqual([['12']])
	})

	it('hands over an empty draft as it is, so the list decides what a blank means', async () => {
		const onAdd = vi.fn<(draft: string) => boolean>(() => false)
		renderSubject(onAdd)

		await userEvent.click(screen.getByRole('button', { name: 'Add pin' }))

		expect(onAdd.mock.calls).toEqual([['']])
	})

	it('shows the placeholder it is given', () => {
		renderSubject(() => true)

		expect(field()).toHaveAttribute('placeholder', '11')
	})
})
