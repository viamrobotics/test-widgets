import '../../../app.css'

import type { Pose } from '@viamrobotics/sdk'

import { fireEvent, render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { assertExists } from '#lib/assert.js'
import { type ComponentProps, createRawSnippet } from 'svelte'
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'

import { POSE_AXES_ROW_PX, POSE_TWO_COLUMN_PX } from '../pose-editor-breakpoints.ts'
import Subject, { type PoseFieldStatus } from '../PoseEditor.svelte'
import { MARGIN_FLOOR_PX, measureOneLineWidth } from './fixtures/margin-floor.ts'

const defaultPose: Pose = { x: 1, y: 2, z: 3, oX: 0, oY: 0, oZ: 1, theta: 90 }

/** Every value as long as its kind of field shows. */
const longestPose: Pose = {
	x: -9999.99,
	y: -9999.99,
	z: -9999.99,
	oX: -0.99,
	oY: -0.99,
	oZ: -0.99,
	theta: -179.99,
}

/** The narrowest viewport WCAG 2.2 reflow (1.4.10) asks a page to fit. */
const NARROW_BOX_PX = 320

let user: ReturnType<typeof userEvent.setup>

function textSnippet(text: string) {
	return createRawSnippet(() => ({ render: () => `<span>${text}</span>` }))
}

function baseProps() {
	return {
		pose: defaultPose,
		onposechange: vi.fn(),
		heading: textSnippet('Pose'),
	}
}

function renderSubject(props: Partial<ComponentProps<typeof Subject>> = {}) {
	return render(Subject, { ...baseProps(), ...props })
}

function renderAtWidth(width: number, props: Partial<ComponentProps<typeof Subject>> = {}) {
	const target = document.createElement('div')
	document.body.append(target)
	onTestFinished(() => {
		target.remove()
	})

	target.style.width = `${width}px`
	return render(Subject, { props: { ...baseProps(), ...props }, target })
}

function statusFor(overrides: Partial<PoseFieldStatus>) {
	return (key: keyof Pose): PoseFieldStatus => ({
		current: defaultPose[key],
		isEdited: true,
		drift: undefined,
		isMoving: false,
		...overrides,
	})
}

interface RowCase {
	name: string
	useRadians: boolean
	hasResets: boolean
}

const rowCases: RowCase[] = [
	{ name: 'in degrees', useRadians: false, hasResets: false },
	{ name: 'in radians', useRadians: true, hasResets: false },
	{ name: 'in degrees with reset buttons', useRadians: false, hasResets: true },
	{ name: 'in radians with reset buttons', useRadians: true, hasResets: true },
]

async function renderRows(width: number, { useRadians, hasResets }: Omit<RowCase, 'name'>) {
	const { container } = renderAtWidth(width, {
		pose: longestPose,
		...(hasResets && {
			fieldStatus: (key: keyof Pose) => ({ ...statusFor({})(key), current: longestPose[key] }),
			onfieldreset: vi.fn(),
		}),
	})
	if (useRadians) await userEvent.click(screen.getByRole('radio', { name: 'Radians' }))
	await document.fonts.ready
	return container
}

/** The name of each field and button whose content is clipped, or that ends past the editor's edge. */
function listCutOff(editor: HTMLElement) {
	const { right } = editor.getBoundingClientRect()
	return [...within(editor).getAllByRole('spinbutton'), ...within(editor).getAllByRole('button')]
		.filter(
			(control) =>
				control.scrollWidth > control.clientWidth || control.getBoundingClientRect().right > right
		)
		.map((control) => control.getAttribute('aria-label') ?? control.id)
}

function resetButton(label: string) {
	return screen.getByRole('button', { name: new RegExp(`^Reset ${label} to`, 'u') })
}

function messageTooltipState(field: HTMLElement) {
	const trigger = field.closest<HTMLElement>('[data-tooltip-trigger]')
	assertExists(trigger, 'The field sits in no tooltip trigger')
	return trigger.dataset.state
}

function frameBorderColor(field: HTMLElement) {
	const frame = field.parentElement
	assertExists(frame, 'The field has no frame')
	return getComputedStyle(frame).borderColor
}

function countLines(group: string) {
	const tops = within(screen.getByRole('group', { name: group }))
		.getAllByRole('spinbutton')
		.map((field) => field.getBoundingClientRect().top)
	return new Set(tops).size
}

function countAxisLines() {
	return { position: countLines('Position (mm)'), orientation: countLines('Orientation') }
}

function queryAxesRow(group: string) {
	const row = screen.getByRole('group', { name: group }).querySelector('[data-point-axes]')
	if (!(row instanceof HTMLElement)) throw new Error(`${group} rendered no axes row`)
	return row
}

function renderHoldingEdits() {
	const onposechange = vi.fn<(pose: Pose, changedKeys: (keyof Pose)[]) => void>()
	const view = renderSubject({ onposechange })
	onposechange.mockImplementation((pose) => {
		void view.rerender({ pose })
	})

	return { onposechange }
}

function xField() {
	const xInput = screen.getAllByRole('spinbutton')[0]
	assertExists(xInput, 'Expected an X input')
	return xInput
}

describe('PoseEditor', () => {
	beforeEach(() => {
		user = userEvent.setup()
	})

	it.each(['X', 'Y', 'Z', 'OX', 'OY', 'OZ', 'θ'])('renders a spinbutton named %s', (name) => {
		renderSubject()

		expect(screen.getByRole('spinbutton', { name })).toBeInTheDocument()
	})

	it('states the position unit once, in the group label, with three fields under it', () => {
		renderSubject()

		const position = screen.getByRole('group', { name: 'Position (mm)' })

		expect(within(position).getAllByRole('spinbutton')).toHaveLength(3)
		expect(within(position).queryByText('mm')).not.toBeInTheDocument()
	})

	it('shows theta with a degree suffix', () => {
		renderSubject()

		expect(screen.getByRole('spinbutton', { name: 'θ' })).toHaveAccessibleDescription('°')
	})

	it('emits pose changes when a value is edited', async () => {
		const { onposechange } = renderHoldingEdits()

		await user.clear(xField())
		await user.type(xField(), '5')

		expect(onposechange).toHaveBeenLastCalledWith({ ...defaultPose, x: 5 }, ['x'])
	})

	it('takes a decimal typed one key at a time', async () => {
		const { onposechange } = renderHoldingEdits()

		await user.clear(xField())
		await user.type(xField(), '7.256')

		expect(onposechange).toHaveBeenLastCalledWith({ ...defaultPose, x: 7.256 }, ['x'])
		expect(xField(), 'the third decimal stays under the cursor').toHaveValue(7.256)
	})

	it('takes a negative number typed into an emptied field', async () => {
		const { onposechange } = renderHoldingEdits()

		await user.clear(xField())
		await user.type(xField(), '-5')

		expect(onposechange).toHaveBeenLastCalledWith({ ...defaultPose, x: -5 }, ['x'])
	})

	it('shows the held value again when an emptied field loses focus', async () => {
		renderHoldingEdits()

		await user.clear(xField())
		await user.tab()

		expect(xField()).toHaveValue(1)
	})

	it('takes a negative number typed into an emptied theta', async () => {
		const { onposechange } = renderHoldingEdits()
		const thetaInput = screen.getByRole('spinbutton', { name: 'θ' })

		await user.clear(thetaInput)
		await user.type(thetaInput, '-45')

		expect(onposechange).toHaveBeenLastCalledWith({ ...defaultPose, theta: -45 }, ['theta'])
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
		const { onposechange } = renderHoldingEdits()

		await user.click(screen.getByRole('radio', { name: 'Radians' }))

		const thetaInput = screen.getByRole('spinbutton', { name: 'θ' })
		await user.clear(thetaInput)
		await user.type(thetaInput, '3.14159')

		expect(onposechange).toHaveBeenLastCalledWith(
			expect.objectContaining({ theta: expect.closeTo(180, 1) }),
			['theta']
		)
	})

	it('reports all seven keys as changed on a paste', async () => {
		vi.spyOn(globalThis.navigator.clipboard, 'readText').mockResolvedValue(
			JSON.stringify({ ...defaultPose, y: 20 })
		)

		const { onposechange } = renderHoldingEdits()

		await user.click(screen.getByRole('button', { name: /paste from clipboard/iu }))

		expect(onposechange).toHaveBeenLastCalledWith({ ...defaultPose, y: 20 }, [
			'x',
			'y',
			'z',
			'oX',
			'oY',
			'oZ',
			'theta',
		])
	})

	it.each([
		{ name: 'under', width: POSE_TWO_COLUMN_PX - 1, columns: 1 },
		{ name: 'beside', width: POSE_TWO_COLUMN_PX, columns: 2 },
	])('puts orientation $name position at $width px', ({ width, columns }) => {
		renderAtWidth(width)

		const lefts = ['Position (mm)', 'Orientation'].map(
			(name) => screen.getByRole('group', { name }).getBoundingClientRect().left
		)

		expect(new Set(lefts).size).toBe(columns)
	})

	it.each(rowCases)('stacks every axis $name 1 px below the row width', async (rowCase) => {
		await renderRows(POSE_AXES_ROW_PX - 1, rowCase)

		expect(countAxisLines()).toEqual({ position: 3, orientation: 4 })
	})

	it.each(rowCases)(
		'puts each axes row on one line $name at the row width, with nothing cut off',
		async (rowCase) => {
			const editor = await renderRows(POSE_AXES_ROW_PX, rowCase)

			expect(countAxisLines()).toEqual({ position: 1, orientation: 1 })
			expect(listCutOff(editor)).toEqual([])
		}
	)

	it.each(rowCases)(
		'keeps each axes row on one line $name in two columns, with nothing cut off',
		async (rowCase) => {
			const editor = await renderRows(POSE_TWO_COLUMN_PX, rowCase)

			expect(countAxisLines()).toEqual({ position: 1, orientation: 1 })
			expect(listCutOff(editor)).toEqual([])
		}
	)

	it.each(rowCases)('cuts nothing off $name in a 320 px box', async (rowCase) => {
		const editor = await renderRows(NARROW_BOX_PX, rowCase)

		expect(listCutOff(editor)).toEqual([])
		expect(editor.scrollWidth).toBeLessThanOrEqual(editor.clientWidth)
	})

	it.each([{ group: 'Position (mm)' }, { group: 'Orientation' }])(
		'fits the $group row in the row width with the margin floor to spare',
		async ({ group }) => {
			await renderRows(POSE_AXES_ROW_PX, { useRadians: true, hasResets: true })

			const needed = measureOneLineWidth(queryAxesRow(group))
			const margin = POSE_AXES_ROW_PX - needed

			expect(
				margin,
				`${group} needs ${needed} px of the ${POSE_AXES_ROW_PX} px row width, a ${margin} px margin against the ${MARGIN_FLOOR_PX} px floor`
			).toBeGreaterThanOrEqual(MARGIN_FLOOR_PX)
		}
	)

	it('keeps the orientation row on one line for a value wider than its bounds declare', async () => {
		renderAtWidth(POSE_AXES_ROW_PX + MARGIN_FLOOR_PX, {
			pose: { ...defaultPose, oX: 123_456.789, theta: 123_456.789 },
		})
		await document.fonts.ready

		expect(countLines('Orientation')).toBe(1)
	})

	it.each([
		{ key: 'y', name: 'Y' },
		{ key: 'z', name: 'Z' },
		{ key: 'oX', name: 'OX' },
		{ key: 'oY', name: 'OY' },
		{ key: 'oZ', name: 'OZ' },
	])('edits $key through the $name field', async ({ key, name }) => {
		const { onposechange } = renderHoldingEdits()
		const input = screen.getByRole('spinbutton', { name })

		await user.clear(input)
		await user.type(input, '5')

		expect(onposechange).toHaveBeenLastCalledWith({ ...defaultPose, [key]: 5 }, [key])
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
		const onposechange = vi.fn()
		renderSubject({ onposechange })

		await user.click(screen.getByRole('button', { name: /paste from clipboard/iu }))

		await vi.waitFor(() => {
			expect(screen.getAllByText('Paste failed')[0]).toBeInTheDocument()
		})

		expect(onposechange).not.toHaveBeenCalled()
	})

	it('warns how far the arm moved in millimeters', () => {
		renderSubject({ fieldStatus: statusFor({ drift: 2.5 }), onfieldreset: vi.fn() })

		expect(screen.getByRole('spinbutton', { name: 'X' })).toHaveAccessibleDescription(
			'Arm moved 2.50 mm.'
		)
	})

	it('warns the theta drift in radians while the unit is radians', async () => {
		renderSubject({ fieldStatus: statusFor({ drift: 90 }), onfieldreset: vi.fn() })

		await user.click(screen.getByRole('radio', { name: 'Radians' }))

		expect(screen.getByRole('spinbutton', { name: 'θ' })).toHaveAccessibleDescription(
			expect.stringContaining('Arm moved 1.57 rad.')
		)
	})

	it('says the edit is kept while the arm is moving', () => {
		renderSubject({ fieldStatus: statusFor({ isMoving: true }), onfieldreset: vi.fn() })

		expect(screen.getByRole('spinbutton', { name: 'X' })).toHaveAccessibleDescription(
			'The arm is moving. Your edit is kept.'
		)
	})

	it.each([
		{ key: 'x', label: 'X' },
		{ key: 'y', label: 'Y' },
		{ key: 'z', label: 'Z' },
		{ key: 'oX', label: 'OX' },
		{ key: 'oY', label: 'OY' },
		{ key: 'oZ', label: 'OZ' },
		{ key: 'theta', label: 'θ' },
	])('calls onfieldreset with $key from the $label reset button', async ({ key, label }) => {
		const onfieldreset = vi.fn()
		renderSubject({ fieldStatus: statusFor({}), onfieldreset })

		await user.click(resetButton(label))

		expect(onfieldreset).toHaveBeenCalledExactlyOnceWith(key)
	})

	it('names a reset button by the current value with its unit', () => {
		renderSubject({ fieldStatus: statusFor({ current: 64.01 }), onfieldreset: vi.fn() })

		expect(screen.getByRole('button', { name: 'Reset X to 64.01 mm' })).toBeInTheDocument()
	})

	it.each([
		{ label: 'X', current: 64.01, text: '64.01 mm' },
		{ label: 'OX', current: 0.5, text: '0.50' },
		{ label: 'θ', current: 45, text: '45.00°' },
	])('shows the live value $text on the $label reset button', ({ label, current, text }) => {
		renderSubject({ fieldStatus: statusFor({ current }), onfieldreset: vi.fn() })

		expect(within(resetButton(label)).getByText(text, { ignore: '[aria-hidden]' })).toBeVisible()
	})

	it('shows the live theta in radians on its reset button while the unit is radians', async () => {
		renderSubject({ fieldStatus: statusFor({ current: 90 }), onfieldreset: vi.fn() })

		await user.click(screen.getByRole('radio', { name: 'Radians' }))

		expect(
			within(resetButton('θ')).getByText('1.57 rad', { ignore: '[aria-hidden]' })
		).toBeVisible()
	})

	it.each([
		{ group: 'position', labels: ['X', 'Y', 'Z'], longest: 'y' as const },
		{ group: 'orientation', labels: ['OX', 'OY', 'OZ', 'θ'], longest: 'theta' as const },
	])('draws the $group reset buttons at one width', async ({ labels, longest }) => {
		renderSubject({
			fieldStatus: (key) => statusFor({ current: key === longest ? -120.5 : 0 })(key),
			onfieldreset: vi.fn(),
		})
		await document.fonts.ready

		const widths = labels.map((label) => resetButton(label).getBoundingClientRect().width)

		expect(new Set(widths).size, `widths ${widths.join(', ')}`).toBe(1)
	})

	it('colors the border of a drifted field with its message closed', () => {
		renderSubject({
			fieldStatus: (key) => statusFor({ drift: key === 'x' ? 2.5 : undefined })(key),
			onfieldreset: vi.fn(),
		})
		const drifted = screen.getByRole('spinbutton', { name: 'X' })

		expect(frameBorderColor(drifted)).not.toBe(
			frameBorderColor(screen.getByRole('spinbutton', { name: 'Y' }))
		)
		expect(messageTooltipState(drifted)).toBe('closed')
	})

	it.each([
		{ label: 'X', status: { drift: 2.5 }, message: 'Arm moved 2.50 mm.' },
		{ label: 'θ', status: { drift: 2.5 }, message: 'Arm moved 2.50°.' },
		{ label: 'X', status: { isMoving: true }, message: 'The arm is moving. Your edit is kept.' },
	])('opens "$message" when $label takes focus', async ({ label, status, message }) => {
		renderSubject({ fieldStatus: statusFor(status), onfieldreset: vi.fn() })

		await fireEvent.focusIn(screen.getByRole('spinbutton', { name: label }))

		expect(await screen.findByRole('tooltip')).toHaveTextContent(message)
	})
})
