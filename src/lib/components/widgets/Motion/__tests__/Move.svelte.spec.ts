import type { ComponentProps } from 'svelte'

import { render, screen, waitFor } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../Move.svelte'

const currentPose = { x: 1, y: 2, z: 3, oX: 0, oY: 0, oZ: 1, theta: 45 }

const STORAGE_KEY = 'test-move'

const worldStateFolder = () => screen.getByRole('button', { name: /^World state\s*Set$/u })

describe('Motion move', () => {
	let user: ReturnType<typeof userEvent.setup>

	beforeEach(() => {
		user = userEvent.setup()
		localStorage.clear()
	})

	const renderSubject = (props: Partial<ComponentProps<typeof Subject>> = {}) =>
		render(Subject, {
			frameName: 'my-arm',
			destination: 'world',
			currentPose,
			isPending: false,
			storageKey: STORAGE_KEY,
			onExecute: vi.fn(),
			...props,
		})

	const execute = () => screen.getByRole('button', { name: /execute/iu })

	it('holds Execute back when no frame is set, and says why', async () => {
		const onExecute = vi.fn()
		renderSubject({ frameName: '', onExecute })

		await user.click(execute())

		expect(execute()).toHaveAttribute('aria-disabled', 'true')
		expect(execute()).not.toHaveAttribute('disabled')
		expect(execute()).toHaveAccessibleDescription('Choose a component to move.')
		expect(onExecute).not.toHaveBeenCalled()
	})

	it('holds Execute back until the first pose is read, and says why', async () => {
		const onExecute = vi.fn()
		renderSubject({ currentPose: undefined, onExecute })

		execute().focus()
		await user.click(execute())

		expect(execute()).toHaveFocus()
		expect(execute()).toHaveAccessibleDescription('Wait for the current pose to load.')
		expect(onExecute).not.toHaveBeenCalled()
	})

	it('executes once the first pose arrives', async () => {
		const onExecute = vi.fn()
		const { rerender } = renderSubject({ currentPose: undefined, onExecute })
		await rerender({ currentPose })

		await user.click(execute())

		expect(execute()).not.toHaveAttribute('aria-disabled')
		expect(onExecute).toHaveBeenCalledTimes(1)
	})

	it('holds Execute back while a move is pending, and says why', async () => {
		const onExecute = vi.fn()
		renderSubject({ isPending: true, onExecute })

		await user.click(execute())

		expect(execute()).toHaveAttribute('aria-disabled', 'true')
		expect(execute()).toHaveAccessibleDescription('Wait for the move in flight to finish.')
		expect(onExecute).not.toHaveBeenCalled()
	})

	it('shows the progress while a move is pending', () => {
		renderSubject({ isPending: true })

		expect(screen.getByRole('progressbar', { name: 'Executing motion' })).toBeInTheDocument()
	})

	it('keeps World state and Constraints in collapsed folders', () => {
		renderSubject()

		expect(screen.getByRole('button', { name: 'World state' })).toHaveAttribute(
			'aria-expanded',
			'false'
		)
		expect(screen.getByRole('button', { name: 'Constraints' })).toHaveAttribute(
			'aria-expanded',
			'false'
		)
		expect(screen.queryByRole('textbox', { name: 'World state' })).not.toBeInTheDocument()
	})

	it('says Set on a collapsed folder that holds a value', () => {
		localStorage.setItem(`${STORAGE_KEY}/world-state`, JSON.stringify('{"obstacles": []}'))

		renderSubject()

		expect(worldStateFolder()).toHaveAttribute('aria-expanded', 'false')
	})

	it('marks a JSON editor invalid and shows the error under it', async () => {
		localStorage.setItem(`${STORAGE_KEY}/world-state`, JSON.stringify('{"obstacles": '))
		renderSubject()

		await user.click(worldStateFolder())

		const editor = screen.getByRole('textbox', { name: 'World state' })
		expect(editor).toHaveAttribute('aria-invalid', 'true')
		expect(editor).toHaveAccessibleDescription(/\S/u)
	})

	it('marks the Constraints editor invalid when its JSON does not parse', async () => {
		localStorage.setItem(`${STORAGE_KEY}/constraints`, JSON.stringify('{"orientationConstraint": '))
		renderSubject()

		await user.click(screen.getByRole('button', { name: /^Constraints\s*Set$/u }))

		const editor = screen.getByRole('textbox', { name: 'Constraints' })
		expect(editor).toHaveAttribute('aria-invalid', 'true')
		expect(editor).toHaveAccessibleDescription(/\S/u)
	})

	it('shows the Constraints value in its editor', async () => {
		const constraints = '{"orientationConstraint": [{"orientationToleranceDegs": 5}]}'
		localStorage.setItem(`${STORAGE_KEY}/constraints`, JSON.stringify(constraints))
		renderSubject()

		await user.click(screen.getByRole('button', { name: /^Constraints\s*Set$/u }))

		const editor = screen.getByRole('textbox', { name: 'Constraints' })
		expect(editor).toHaveAttribute('aria-invalid', 'false')
		expect(editor.textContent).toContain(constraints)
	})

	it('clears the error once the JSON parses', async () => {
		localStorage.setItem(`${STORAGE_KEY}/world-state`, JSON.stringify('"obstacles": []}'))
		renderSubject()
		await user.click(worldStateFolder())
		const editor = screen.getByRole('textbox', { name: 'World state' })
		expect(editor).toHaveAttribute('aria-invalid', 'true')

		await user.click(editor)
		await user.keyboard('{{')

		await waitFor(() => {
			expect(editor).toHaveAttribute('aria-invalid', 'false')
		})
		expect(editor).not.toHaveAttribute('aria-describedby')
	})

	it('leaves a JSON editor valid when its value parses', async () => {
		localStorage.setItem(`${STORAGE_KEY}/world-state`, JSON.stringify('{"obstacles": []}'))
		renderSubject()

		await user.click(worldStateFolder())

		const editor = screen.getByRole('textbox', { name: 'World state' })
		expect(editor).toHaveAttribute('aria-invalid', 'false')
		expect(editor).not.toHaveAttribute('aria-describedby')
	})

	it('executes with the stored world state JSON', async () => {
		const onExecute = vi.fn()
		localStorage.setItem(`${STORAGE_KEY}/world-state`, JSON.stringify('{"obstacles": []}'))
		renderSubject({ onExecute })

		await user.click(execute())

		expect(onExecute).toHaveBeenCalledWith(
			expect.objectContaining({ worldStateJson: '{"obstacles": []}' })
		)
	})

	it('executes with the stored constraints JSON', async () => {
		const onExecute = vi.fn()
		const constraints = '{"orientationConstraint": [{"orientationToleranceDegs": 5}]}'
		localStorage.setItem(`${STORAGE_KEY}/constraints`, JSON.stringify(constraints))
		renderSubject({ onExecute })

		await user.click(execute())

		expect(onExecute).toHaveBeenCalledWith(
			expect.objectContaining({ constraintsJson: constraints })
		)
	})

	it('keeps typed JSON when it mounts again under the same storage key', async () => {
		const first = renderSubject()
		await user.click(screen.getByRole('button', { name: 'World state' }))
		await user.click(screen.getByRole('textbox', { name: 'World state' }))
		await user.keyboard('1')
		first.unmount()

		renderSubject()

		expect(worldStateFolder()).toBeInTheDocument()
	})

	it('does not show JSON stored under another storage key', () => {
		localStorage.setItem('other-move/world-state', JSON.stringify('{"obstacles": []}'))

		renderSubject()

		expect(screen.getByRole('button', { name: 'World state' })).toBeInTheDocument()
		expect(screen.queryByRole('button', { name: /^World state\s*Set$/u })).not.toBeInTheDocument()
	})

	it('disables the Reset buttons of unedited fields once a current pose is read', () => {
		renderSubject()

		expect(
			screen
				.getAllByRole('button', { name: /^Reset / })
				.map((button) => button.getAttribute('aria-disabled'))
		).toEqual(['true', 'true', 'true'])
	})

	it('shows no Reset button on an edited field before a current pose is read', async () => {
		renderSubject({ currentPose: undefined })

		await user.type(screen.getByRole('spinbutton', { name: 'X' }), '9')

		expect(screen.queryByRole('button', { name: /^Reset/ })).not.toBeInTheDocument()
	})

	it('holds an edited field and restores it to the current pose', async () => {
		const onExecute = vi.fn()
		renderSubject({ onExecute })
		const x = screen.getByRole('spinbutton', { name: 'X' })
		const y = screen.getByRole('spinbutton', { name: 'Y' })
		await user.clear(x)
		await user.type(x, '9')
		await user.clear(y)
		await user.type(y, '8')

		await user.click(screen.getByRole('button', { name: 'Reset X to 1.00 mm' }))
		await user.click(execute())

		expect(onExecute).toHaveBeenCalledWith(
			expect.objectContaining({ pose: { ...currentPose, x: 1, y: 8 } })
		)
	})

	it('follows the live pose on a field that is not edited', async () => {
		const { rerender } = renderSubject()

		await rerender({ currentPose: { ...currentPose, y: 20 } })

		expect(screen.getByRole('spinbutton', { name: 'Y' })).toHaveValue(20)
	})

	it.each([
		['frameName', { frameName: 'my-gripper' }],
		['destination', { destination: 'base' }],
	])('starts from the live pose again when the %s changes', async (_name, change) => {
		const { rerender } = renderSubject()
		const x = screen.getByRole('spinbutton', { name: 'X' })
		await user.clear(x)
		await user.type(x, '9')
		await user.tab()

		await rerender(change)

		expect(screen.getByRole('spinbutton', { name: 'X' })).toHaveValue(currentPose.x)
	})

	it('uses the destination frame as the reference frame on execute', async () => {
		const onExecute = vi.fn()
		renderSubject({ destination: 'base', onExecute })

		await user.click(execute())

		expect(onExecute).toHaveBeenCalledWith(expect.objectContaining({ referenceFrame: 'base' }))
	})

	it('pre-fills every pose field from the current pose', () => {
		renderSubject()

		expect(screen.getByRole('spinbutton', { name: 'X' })).toHaveValue(1)
		expect(screen.getByRole('spinbutton', { name: 'Y' })).toHaveValue(2)
		expect(screen.getByRole('spinbutton', { name: 'Z' })).toHaveValue(3)
		expect(screen.getByRole('spinbutton', { name: 'OX' })).toHaveValue(0)
		expect(screen.getByRole('spinbutton', { name: 'OY' })).toHaveValue(0)
		expect(screen.getByRole('spinbutton', { name: 'OZ' })).toHaveValue(1)
		expect(screen.getByRole('spinbutton', { name: 'θ' })).toHaveValue(45)
	})

	it('executes with the pre-filled current pose when unedited', async () => {
		const onExecute = vi.fn()
		renderSubject({ onExecute })

		await user.click(execute())

		expect(onExecute).toHaveBeenCalledWith(expect.objectContaining({ pose: currentPose }))
	})
})
