import '../../../app.css'

import type { Pose } from '@viamrobotics/sdk'

import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { assertExists } from '#lib/assert.js'
import { type ComponentProps, createRawSnippet } from 'svelte'
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'

import Subject, { type PoseFieldStatus } from '../PoseEditor.svelte'

const textSnippet = (text: string) =>
	createRawSnippet(() => ({ render: () => `<span>${text}</span>` }))

const defaultPose: Pose = { x: 1, y: 2, z: 3, oX: 0, oY: 0, oZ: 1, theta: 90 }

describe('PoseEditor', () => {
	let user: ReturnType<typeof userEvent.setup>

	beforeEach(() => {
		user = userEvent.setup()
	})

	const baseProps = () => ({
		pose: defaultPose,
		onPoseChange: vi.fn(),
		heading: textSnippet('Pose'),
	})

	const renderSubject = (props: Partial<ComponentProps<typeof Subject>> = {}) =>
		render(Subject, { ...baseProps(), ...props })

	const renderAtWidth = (width: number) => {
		const target = document.createElement('div')
		document.body.append(target)
		onTestFinished(() => {
			target.remove()
		})
		target.style.width = `${width}px`
		return render(Subject, { props: baseProps(), target })
	}

	const statusFor =
		(overrides: Partial<PoseFieldStatus>) =>
		(key: keyof Pose): PoseFieldStatus => ({
			current: defaultPose[key],
			isEdited: true,
			drift: undefined,
			isMoving: false,
			...overrides,
		})

	const renderHoldingEdits = () => {
		const onPoseChange = vi.fn<(pose: Pose, changedKeys: (keyof Pose)[]) => void>()
		const view = renderSubject({ onPoseChange })
		onPoseChange.mockImplementation((pose) => {
			void view.rerender({ pose })
		})
		return { onPoseChange }
	}

	const xField = () => {
		const xInput = screen.getAllByRole('spinbutton')[0]
		assertExists(xInput, 'Expected an X input')
		return xInput
	}

	it.each(['X', 'Y', 'Z', 'OX', 'OY', 'OZ', 'θ'])('renders a spinbutton named %s', (name) => {
		renderSubject()

		expect(screen.getByRole('spinbutton', { name })).toBeInTheDocument()
	})

	it('states the position unit once, in the group label, with three fields under it', () => {
		renderSubject()

		const position = screen.getByRole('group', { name: 'Position, mm' })

		expect(within(position).getAllByRole('spinbutton')).toHaveLength(3)
		expect(within(position).queryByText('mm')).not.toBeInTheDocument()
	})

	it('shows theta with a degree suffix', () => {
		renderSubject()

		expect(screen.getByRole('spinbutton', { name: 'θ' })).toHaveAccessibleDescription('°')
	})

	it('shows the description in an info tooltip when provided', async () => {
		renderSubject({ description: textSnippet('expressed in the reference frame') })

		screen.getByRole('button', { name: 'About Pose' }).focus()

		expect(
			await screen.findByRole('tooltip', { name: /expressed in the reference frame/iu })
		).toBeInTheDocument()
	})

	it('emits pose changes when a value is edited', async () => {
		const { onPoseChange } = renderHoldingEdits()

		await user.clear(xField())
		await user.type(xField(), '5')

		expect(onPoseChange).toHaveBeenLastCalledWith({ ...defaultPose, x: 5 }, ['x'])
	})

	it('takes a decimal typed one key at a time', async () => {
		const { onPoseChange } = renderHoldingEdits()

		await user.clear(xField())
		await user.type(xField(), '7.256')

		expect(onPoseChange).toHaveBeenLastCalledWith({ ...defaultPose, x: 7.256 }, ['x'])
		expect(xField(), 'the third decimal stays under the cursor').toHaveValue(7.256)
	})

	it('takes a negative number typed into an emptied field', async () => {
		const { onPoseChange } = renderHoldingEdits()

		await user.clear(xField())
		await user.type(xField(), '-5')

		expect(onPoseChange).toHaveBeenLastCalledWith({ ...defaultPose, x: -5 }, ['x'])
	})

	it('shows the held value again when an emptied field loses focus', async () => {
		renderHoldingEdits()

		await user.clear(xField())
		await user.tab()

		expect(xField()).toHaveValue(1)
	})

	it('takes a negative number typed into an emptied theta', async () => {
		const { onPoseChange } = renderHoldingEdits()
		const thetaInput = screen.getByRole('spinbutton', { name: 'θ' })

		await user.clear(thetaInput)
		await user.type(thetaInput, '-45')

		expect(onPoseChange).toHaveBeenLastCalledWith({ ...defaultPose, theta: -45 }, ['theta'])
		expect(thetaInput).toHaveValue(-45)
	})

	it('shows theta again when its emptied field loses focus', async () => {
		renderHoldingEdits()
		const thetaInput = screen.getByRole('spinbutton', { name: 'θ' })

		await user.clear(thetaInput)
		expect(thetaInput, 'the field stays empty while focused').toHaveValue(null)

		await user.tab()
		expect(thetaInput, 'a blur shows the pose angle again').toHaveValue(90)
	})

	it('emits theta in degrees even when editing in radians', async () => {
		const { onPoseChange } = renderHoldingEdits()

		await user.click(screen.getByRole('radio', { name: 'Radians' }))

		const thetaInput = screen.getByRole('spinbutton', { name: 'θ' })
		await user.clear(thetaInput)
		await user.type(thetaInput, '3.14159')

		expect(onPoseChange).toHaveBeenLastCalledWith(
			expect.objectContaining({ theta: expect.closeTo(180, 1) }),
			['theta']
		)
	})

	it('reports all seven keys as changed on a paste', async () => {
		vi.spyOn(globalThis.navigator.clipboard, 'readText').mockResolvedValue(
			JSON.stringify({ ...defaultPose, y: 20 })
		)
		const { onPoseChange } = renderHoldingEdits()

		await user.click(screen.getByRole('button', { name: /paste from clipboard/iu }))

		expect(onPoseChange).toHaveBeenLastCalledWith({ ...defaultPose, y: 20 }, [
			'x',
			'y',
			'z',
			'oX',
			'oY',
			'oZ',
			'theta',
		])
	})

	it('stacks orientation under position at 735 px', () => {
		renderAtWidth(735)

		const position = screen.getByRole('group', { name: 'Position, mm' })
		const orientation = screen.getByRole('group', { name: 'Orientation' })

		expect(
			orientation.getBoundingClientRect().top,
			'orientation sits below the position row'
		).toBeGreaterThan(position.getBoundingClientRect().bottom - 1)
	})

	it('puts orientation beside position at 738 px', () => {
		renderAtWidth(738)

		const position = screen.getByRole('group', { name: 'Position, mm' })
		const orientation = screen.getByRole('group', { name: 'Orientation' })

		expect(orientation.getBoundingClientRect().top, 'orientation shares the position row').toBe(
			position.getBoundingClientRect().top
		)
	})

	it('puts θ in one row with the three orientation axes at 389 px', async () => {
		renderAtWidth(389)
		await document.fonts.ready

		const rowTops = within(screen.getByRole('group', { name: 'Orientation' }))
			.getAllByRole('spinbutton')
			.map((field) => field.getBoundingClientRect().top)

		expect(rowTops, 'the card-width Orientation container from the arm test card').toEqual(
			Array.from({ length: 4 }, () => rowTops[0])
		)
	})

	it('keeps θ in radians in one row with the three orientation axes at 389 px', async () => {
		renderAtWidth(389)
		await document.fonts.ready

		await user.click(screen.getByRole('radio', { name: 'Radians' }))

		const rowTops = () =>
			within(screen.getByRole('group', { name: 'Orientation' }))
				.getAllByRole('spinbutton')
				.map((field) => field.getBoundingClientRect().top)
		await expect
			.poll(() => new Set(rowTops()).size, {
				message: 'the card-width Orientation container from the arm test card, θ in radians',
			})
			.toBe(1)
	})

	it('keeps the position axes on one row beside orientation at 738 px', () => {
		renderAtWidth(738)

		const [first, second] = within(
			screen.getByRole('group', { name: 'Position, mm' })
		).getAllByRole('spinbutton')
		assertExists(first, 'Expected a first position axis')
		assertExists(second, 'Expected a second position axis')

		expect(first.getBoundingClientRect().top, 'the first two axes share a row').toBe(
			second.getBoundingClientRect().top
		)
	})

	it.each([
		{ key: 'y', name: 'Y' },
		{ key: 'z', name: 'Z' },
		{ key: 'oX', name: 'OX' },
		{ key: 'oY', name: 'OY' },
		{ key: 'oZ', name: 'OZ' },
	])('edits $key through the $name field', async ({ key, name }) => {
		const { onPoseChange } = renderHoldingEdits()
		const input = screen.getByRole('spinbutton', { name })

		await user.clear(input)
		await user.type(input, '5')

		expect(onPoseChange).toHaveBeenLastCalledWith({ ...defaultPose, [key]: 5 }, [key])
	})

	it('shows theta in radians after the unit is toggled', async () => {
		renderSubject()

		await user.click(screen.getByRole('radio', { name: 'Radians' }))

		expect(screen.getByRole('spinbutton', { name: 'θ' })).toHaveValue(1.57)
	})

	it('drops a typed theta draft when the unit is toggled', async () => {
		renderHoldingEdits()
		const thetaInput = screen.getByRole('spinbutton', { name: 'θ' })
		await user.clear(thetaInput)
		await user.type(thetaInput, '45.123')

		await user.click(screen.getByRole('radio', { name: 'Radians' }))

		expect(thetaInput).toHaveValue(0.79)
	})

	it('copies the pose with theta in degrees while editing in radians', async () => {
		const writeText = vi.spyOn(globalThis.navigator.clipboard, 'writeText')
		writeText.mockResolvedValue()
		renderSubject()
		await user.click(screen.getByRole('radio', { name: 'Radians' }))

		await user.click(screen.getByRole('button', { name: /copy to clipboard/iu }))

		expect(writeText).toHaveBeenCalledExactlyOnceWith(JSON.stringify(defaultPose))
	})

	it('leaves the pose unchanged on a paste of invalid text', async () => {
		vi.spyOn(globalThis.navigator.clipboard, 'readText').mockResolvedValue('not a pose')
		const onPoseChange = vi.fn()
		renderSubject({ onPoseChange })

		await user.click(screen.getByRole('button', { name: /paste from clipboard/iu }))

		await vi.waitFor(() => {
			expect(screen.getAllByText('Paste failed')[0]).toBeInTheDocument()
		})
		expect(onPoseChange).not.toHaveBeenCalled()
	})

	it('renders no About button without a description', () => {
		renderSubject()

		expect(screen.queryByRole('button', { name: /about/iu })).not.toBeInTheDocument()
	})

	it('warns how far the arm moved in millimeters', () => {
		renderSubject({ fieldStatus: statusFor({ drift: 2.5 }), onFieldReset: vi.fn() })

		expect(screen.getByRole('spinbutton', { name: 'X' })).toHaveAccessibleDescription(
			'Arm moved 2.50 mm.'
		)
	})

	it('warns the theta drift in radians while the unit is radians', async () => {
		renderSubject({ fieldStatus: statusFor({ drift: 90 }), onFieldReset: vi.fn() })

		await user.click(screen.getByRole('radio', { name: 'Radians' }))

		expect(screen.getByRole('spinbutton', { name: 'θ' })).toHaveAccessibleDescription(
			expect.stringContaining('Arm moved 1.57 rad.')
		)
	})

	it('says the edit is kept while the arm is moving', () => {
		renderSubject({ fieldStatus: statusFor({ isMoving: true }), onFieldReset: vi.fn() })

		expect(screen.getByRole('spinbutton', { name: 'X' })).toHaveAccessibleDescription(
			'The arm is moving. Your edit is kept.'
		)
	})

	it.each([
		{ key: 'x', label: 'X' },
		{ key: 'y', label: 'Y' },
		{ key: 'z', label: 'Z' },
	])('calls onFieldReset with $key from the $label reset button', async ({ key, label }) => {
		const onFieldReset = vi.fn()
		renderSubject({ fieldStatus: statusFor({}), onFieldReset })

		await user.click(screen.getByRole('button', { name: new RegExp(`^Reset ${label} to`, 'u') }))

		expect(onFieldReset).toHaveBeenCalledExactlyOnceWith(key)
	})

	it('names a reset button by the current value with its unit', () => {
		renderSubject({ fieldStatus: statusFor({ current: 64.01 }), onFieldReset: vi.fn() })

		expect(screen.getByRole('button', { name: 'Reset X to 64.01 mm' })).toBeInTheDocument()
	})
})
