import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../FrameSelect.svelte'

const options = ['my-arm', 'my-gripper']

describe('Motion frame select', () => {
	let user: ReturnType<typeof userEvent.setup>

	beforeEach(() => {
		user = userEvent.setup()
	})

	it('is named by its label', () => {
		render(Subject, { value: 'my-arm', options, label: 'Component', onChange: vi.fn() })

		expect(screen.getByRole('combobox', { name: 'Component' })).toBeInTheDocument()
	})

	it('reads "Select a frame…" while no frame is chosen', () => {
		render(Subject, { value: '', options, label: 'Component', onChange: vi.fn() })

		expect(screen.getByRole('combobox', { name: 'Component' })).toHaveTextContent('Select a frame…')
	})

	it('shows a value that is not among the options as it is', () => {
		render(Subject, { value: 'missing', options, label: 'Component', onChange: vi.fn() })

		expect(screen.getByRole('combobox', { name: 'Component' })).toHaveTextContent('missing')
	})

	it('lists an option per frame', async () => {
		render(Subject, { value: '', options, label: 'Component', onChange: vi.fn() })

		await user.click(screen.getByRole('combobox', { name: 'Component' }))

		expect(screen.getAllByRole('option')).toHaveLength(2)
		expect(screen.getByRole('option', { name: 'my-arm' })).toBeInTheDocument()
		expect(screen.getByRole('option', { name: 'my-gripper' })).toBeInTheDocument()
	})

	it('emits the selected frame name', async () => {
		const onChange = vi.fn()
		render(Subject, { value: '', options, label: 'Component', onChange })

		await user.click(screen.getByRole('combobox', { name: 'Component' }))
		await user.click(screen.getByRole('option', { name: 'my-gripper' }))

		expect(onChange).toHaveBeenCalledWith('my-gripper')
	})

	it('does not emit a change when it mounts', () => {
		const onChange = vi.fn()
		render(Subject, { value: 'my-arm', options, label: 'Component', onChange })

		expect(onChange).not.toHaveBeenCalled()
	})

	it('shows the current value', () => {
		render(Subject, { value: 'my-arm', options, label: 'Component', onChange: vi.fn() })

		expect(screen.getByRole('combobox', { name: 'Component' })).toHaveTextContent('my-arm')
	})
})
