import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'

import Subject from '../FrameSelect.svelte'

const options = ['my-arm', 'my-gripper']

let user: ReturnType<typeof userEvent.setup>

describe('Motion frame select', () => {
	beforeEach(() => {
		user = userEvent.setup()
	})

	it('is named by its label', () => {
		render(Subject, { value: 'my-arm', options, label: 'Component' })

		expect(screen.getByRole('combobox', { name: 'Component' })).toBeInTheDocument()
	})

	it('reads "Select a frame…" while no frame is chosen', () => {
		render(Subject, { value: '', options, label: 'Component' })

		expect(screen.getByRole('combobox', { name: 'Component' })).toHaveTextContent('Select a frame…')
	})

	it('shows a value that is not among the options as it is', () => {
		render(Subject, { value: 'missing', options, label: 'Component' })

		expect(screen.getByRole('combobox', { name: 'Component' })).toHaveTextContent('missing')
	})

	it('lists an option per frame', async () => {
		render(Subject, { value: '', options, label: 'Component' })

		await user.click(screen.getByRole('combobox', { name: 'Component' }))

		expect(screen.getAllByRole('option')).toHaveLength(2)
		expect(screen.getByRole('option', { name: 'my-arm' })).toBeInTheDocument()
		expect(screen.getByRole('option', { name: 'my-gripper' })).toBeInTheDocument()
	})

	it('binds the selected frame name', async () => {
		const bound = { value: '' }
		render(Subject, {
			get value() {
				return bound.value
			},
			set value(next: string) {
				bound.value = next
			},
			options,
			label: 'Component',
		})

		await user.click(screen.getByRole('combobox', { name: 'Component' }))
		await user.click(screen.getByRole('option', { name: 'my-gripper' }))

		expect(bound.value).toBe('my-gripper')
	})

	it('does not change the bound value when it mounts', () => {
		const bound = { value: 'my-arm' }
		render(Subject, {
			get value() {
				return bound.value
			},
			set value(next: string) {
				bound.value = 'changed'
				void next
			},
			options,
			label: 'Component',
		})

		expect(bound.value).toBe('my-arm')
	})

	it('shows the current value', () => {
		render(Subject, { value: 'my-arm', options, label: 'Component' })

		expect(screen.getByRole('combobox', { name: 'Component' })).toHaveTextContent('my-arm')
	})
})
