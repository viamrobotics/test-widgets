import { fireEvent, render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { GantryClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import { settle } from '#lib/components/__tests__/fixtures/fake-timers.js'
import { waitOutDebounce } from '#lib/components/__tests__/fixtures/jog-queue-timers.js'
import { statusLine } from '#lib/components/__tests__/fixtures/locators.js'
import {
	holdRefetches,
	mutationArgs,
	mutationCall,
	mutationCalls,
	queryRequest,
	refetchCall,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { DEFAULT_JOG_QUEUE_TIMING } from '#lib/components/useJogQueue.svelte.js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../QuickMoveWidget.svelte'
import Stop from '../StopWidget.svelte'

let user: ReturnType<typeof userEvent.setup>

function renderSubject(extra: { axisNames?: string[]; defaultSpeedsMmPerSec?: number[] } = {}) {
	render(InWidgetsProvider, {
		props: {
			component: Subject,
			props: { partID: 'test-part', resourceName: 'test-gantry', ...extra },
		},
	})
}

function stepper(name: string) {
	return screen.getByRole('button', { name })
}

function axisSlider(name: string) {
	return screen.getByRole('slider', { name })
}

async function dragAxis(name: string, value: string) {
	await fireEvent.input(axisSlider(name), { target: { value } })
}

async function tap(name: string) {
	await user.click(stepper(name))
	await waitOutDebounce()
}

function axisBadge(name: string) {
	return within(screen.getByRole('group', { name })).getByTestId('jog-move')
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Gantry QuickMove control', () => {
	beforeEach(() => {
		vi.useFakeTimers()
		user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
		stageQuery(GantryClient, 'getPosition', { data: [11, 22] })
		stageQuery(GantryClient, 'getLengths', { data: [1000, 600] })
	})

	afterEach(() => {
		vi.useRealTimers()
	})

	it('renders a jog row for each axis from the current positions', () => {
		renderSubject()

		expect(screen.getByRole('group', { name: 'Axis 0' })).toHaveTextContent(
			'−10 mm +10 mm 11.00 mm'
		)

		expect(screen.getByRole('group', { name: 'Axis 1' })).toHaveTextContent(
			'−10 mm +10 mm 22.00 mm'
		)
	})

	it.each([
		{
			name: 'second axis moved up ten',
			button: '+10 mm, Axis 1',
			goal: [11, 32],
		},
		{
			name: 'first axis moved down to 1',
			button: '−10 mm, Axis 0',
			goal: [1, 22],
		},
	])(
		'sends one MoveToPosition with the $name and every axis at 50 mm/s',
		async ({ button, goal }) => {
			renderSubject()

			await tap(button)

			expect(mutationArgs()).toEqual([[goal, [50, 50]]])
		}
	)

	it('steps by the picked Step', async () => {
		renderSubject()
		await user.click(screen.getByRole('combobox', { name: 'Step' }))
		await user.click(await screen.findByRole('option', { name: '50 mm' }))

		await tap('+50 mm, Axis 1')

		expect(mutationArgs()).toEqual([
			[
				[11, 72],
				[50, 50],
			],
		])
	})

	it('sends every axis at the typed Speed', async () => {
		renderSubject()
		const speed = screen.getByRole('spinbutton', { name: 'Speed' })
		await user.clear(speed)
		await user.type(speed, '20')

		await tap('+10 mm, Axis 0')

		expect(mutationArgs()).toEqual([
			[
				[21, 22],
				[20, 20],
			],
		])
	})

	it('adds quick presses on an axis into one MoveToPosition', async () => {
		renderSubject()

		await user.click(stepper('+10 mm, Axis 1'))
		await user.click(stepper('+10 mm, Axis 1'))
		await user.click(stepper('+10 mm, Axis 1'))
		await waitOutDebounce()

		expect(mutationArgs()).toEqual([
			[
				[11, 52],
				[50, 50],
			],
		])
	})

	it('badges the queued target and sends nothing until the presses go quiet', async () => {
		renderSubject()

		await user.click(stepper('+10 mm, Axis 1'))
		await user.click(stepper('+10 mm, Axis 1'))

		expect(axisBadge('Axis 1')).toHaveTextContent('42.00 mm')
		expect(mutationArgs()).toEqual([])
	})

	it('keeps adding while a stepper is held and sends the total once after release', async () => {
		renderSubject()

		await user.pointer({ target: stepper('+10 mm, Axis 1'), keys: '[MouseLeft>]' })
		await vi.advanceTimersByTimeAsync(
			DEFAULT_JOG_QUEUE_TIMING.holdRepeatDelayMs + 2 * DEFAULT_JOG_QUEUE_TIMING.holdRepeatIntervalMs
		)

		await user.pointer({ keys: '[/MouseLeft]' })
		await waitOutDebounce()

		expect(mutationArgs()).toEqual([
			[
				[11, 52],
				[50, 50],
			],
		])
	})

	it('stops a jog at the length GetLengths reports', async () => {
		stageQuery(GantryClient, 'getPosition', { data: [11, 595] })
		renderSubject()

		await tap('+10 mm, Axis 1')

		expect(mutationArgs()).toEqual([
			[
				[11, 600],
				[50, 50],
			],
		])
	})

	it('reads a 0 length as unclamped', async () => {
		stageQuery(GantryClient, 'getPosition', { data: [11, 595] })
		stageQuery(GantryClient, 'getLengths', { data: [1000, 0] })
		renderSubject()

		await tap('+10 mm, Axis 1')

		expect(mutationArgs()).toEqual([
			[
				[11, 605],
				[50, 50],
			],
		])
	})

	it('stops a jog down at 0', async () => {
		stageQuery(GantryClient, 'getPosition', { data: [3, 22] })
		renderSubject()

		await tap('−10 mm, Axis 0')

		expect(mutationArgs()).toEqual([
			[
				[0, 22],
				[50, 50],
			],
		])
	})

	it('sends nothing while the Speed field is empty', async () => {
		renderSubject()
		await user.clear(screen.getByRole('spinbutton', { name: 'Speed' }))

		await tap('+10 mm, Axis 0')

		expect(mutationCalls()).toEqual([])
	})

	it('marks the Speed field invalid and describes it with the error', async () => {
		renderSubject()

		await user.clear(screen.getByRole('spinbutton', { name: 'Speed' }))

		const speed = screen.getByRole('spinbutton', { name: 'Speed' })
		expect(speed).toBeInvalid()
		expect(speed).toHaveAccessibleDescription(
			expect.stringContaining('Enter a speed above 0 mm/s.')
		)
	})

	it('describes each jog button with the reason while the Speed is invalid', async () => {
		renderSubject()

		await user.clear(screen.getByRole('spinbutton', { name: 'Speed' }))

		const axis0 = stepper('+10 mm, Axis 0')
		const axis1 = stepper('+10 mm, Axis 1')
		expect(axis0).toBeDisabled()
		expect(axis0).not.toHaveAttribute('disabled')
		expect(axis0).not.toHaveAttribute('aria-busy')
		expect(axis0).toHaveAccessibleDescription('Enter a speed above 0 mm/s to jog.')
		expect(axis1).toBeDisabled()
		expect(axis1).not.toHaveAttribute('disabled')
		expect(axis1).not.toHaveAttribute('aria-busy')
		expect(axis1).toHaveAccessibleDescription('Enter a speed above 0 mm/s to jog.')
	})

	it('draws the jog row held back under a busy loading bar while the lengths are still loading', () => {
		stageQuery(GantryClient, 'getLengths', {})

		renderSubject()

		expect(screen.getByRole('progressbar', { name: 'Loading' })).toBeInTheDocument()
		const axis1 = stepper('+10 mm, Axis 1')
		expect(axis1).toHaveAttribute('aria-disabled', 'true')
		expect(axis1.closest('[aria-busy]')).toHaveAttribute('aria-busy', 'true')
	})

	it('does not hold the jog buttons back when the lengths fail to load', () => {
		stageQuery(GantryClient, 'getLengths', { error: new Error('lengths unavailable') })

		renderSubject()

		expect(stepper('+10 mm, Axis 1')).not.toHaveAttribute('aria-disabled')
	})

	it('jogs past the last known length when the lengths fail to load', async () => {
		stageQuery(GantryClient, 'getPosition', { data: [11, 595] })
		stageQuery(GantryClient, 'getLengths', { error: new Error('lengths unavailable') })
		renderSubject()

		await tap('+10 mm, Axis 1')

		expect(mutationArgs()).toEqual([
			[
				[11, 605],
				[50, 50],
			],
		])
	})

	it('warns on every axis that jogs have no upper limit when the lengths fail to load', () => {
		stageQuery(GantryClient, 'getLengths', { error: new Error('lengths unavailable') })

		renderSubject()

		for (const name of ['+10 mm, Axis 0', '+10 mm, Axis 1']) {
			expect(stepper(name)).toHaveAccessibleDescription(
				'Axis length unknown. Jogs have no upper limit.'
			)
		}
	})

	it('draws no upper-limit warning while the lengths are fine', () => {
		renderSubject()

		expect(stepper('+10 mm, Axis 0')).not.toHaveAccessibleDescription()
	})

	it("shows a failed lengths read in the section's error indicator", async () => {
		stageQuery(GantryClient, 'getLengths', { error: new Error('lengths unavailable') })
		renderSubject()

		await fireEvent.click(screen.getByRole('button', { name: 'Quick move: 1 error, show details' }))

		expect(screen.getByText(/lengths unavailable/iu)).toBeInTheDocument()
	})

	it('reads the position once, with no timer', () => {
		renderSubject()

		expect(queryRequest('getPosition').options).toEqual({ refetchInterval: false })
	})

	it('reads the position and the lengths again from Refresh', async () => {
		renderSubject()
		const positionBefore = queryRequest('getPosition').fetches
		const lengthsBefore = queryRequest('getLengths').fetches

		await user.click(screen.getByRole('button', { name: 'Refresh' }))

		expect(queryRequest('getPosition').fetches).toBe(positionBefore + 1)
		expect(queryRequest('getLengths').fetches).toBe(lengthsBefore + 1)
	})

	it('reads the position again after a step', async () => {
		renderSubject()
		await tap('+10 mm, Axis 0')
		const before = queryRequest('getPosition').fetches

		await mutationCall('moveToPosition').resolve()

		await settle()

		expect(queryRequest('getPosition').fetches).toBe(before + 1)
	})

	it('says on its own row that a jog was not sent when another axis moved first', async () => {
		renderSubject()

		await user.click(stepper('+10 mm, Axis 0'))
		await user.click(stepper('+10 mm, Axis 1'))
		await waitOutDebounce()

		const droppedRow = within(screen.getByRole('group', { name: 'Axis 1' }))
		expect(droppedRow.getByTestId('jog-notice')).toHaveTextContent(
			'Not sent. The gantry was already moving.'
		)

		expect(droppedRow.queryByTestId('jog-move')).not.toBeInTheDocument()
		expect(axisBadge('Axis 0')).toHaveClass('readout-pending')
		expect(statusLine()).toMatchTextContent(/^Moving Axis 0 to/u)
	})

	it('writes "Move failed" to the status line after a step fails', async () => {
		renderSubject()
		await tap('+10 mm, Axis 0')

		await mutationCall('moveToPosition').reject(new Error('gantry refused to move'))
		await settle()

		expect(statusLine()).toHaveTextContent('Move failed')
		expect(statusLine()).toHaveClass('text-danger-dark')
	})

	it('replaces "Move failed" with the next move once it is sent', async () => {
		renderSubject()
		await tap('+10 mm, Axis 0')
		await mutationCall('moveToPosition').reject(new Error('gantry refused to move'))
		await settle()

		await tap('+10 mm, Axis 0')

		expect(statusLine()).toHaveTextContent('Moving Axis 0 to 21.00 mm')
		expect(statusLine()).not.toHaveClass('text-danger-dark')
	})

	it('badges the axis with the target of the move in flight', async () => {
		renderSubject()

		await tap('+10 mm, Axis 1')

		expect(axisBadge('Axis 1')).toHaveTextContent('32.00 mm')
	})

	it('names the move in flight on the status line', async () => {
		renderSubject()

		await tap('+10 mm, Axis 1')

		expect(statusLine()).toHaveTextContent('Moving Axis 1 to 32.00 mm')
	})

	it.each([
		{
			name: 'of the same length as the lengths',
			axisNames: ['x', 'y'],
			lengths: { data: [1000, 600] },
			first: 'x',
			second: 'y',
		},
		{
			name: 'of the wrong length',
			axisNames: ['x'],
			lengths: { data: [1000, 600] },
			first: 'Axis 0',
			second: 'Axis 1',
		},
		{
			name: 'given while the lengths are unavailable',
			axisNames: ['x', 'y'],
			lengths: { error: new Error('lengths unavailable') },
			first: 'Axis 0',
			second: 'Axis 1',
		},
	])('names the rows from axisNames $name', ({ axisNames, lengths, first, second }) => {
		stageQuery(GantryClient, 'getLengths', lengths)

		renderSubject({ axisNames })

		expect(screen.getByRole('group', { name: first })).toBeInTheDocument()
		expect(screen.getByRole('group', { name: second })).toBeInTheDocument()
	})

	it('names the jog buttons from axisNames', () => {
		renderSubject({ axisNames: ['x', 'y'] })

		expect(screen.getByRole('group', { name: 'x' })).toHaveTextContent('−10 mm +10 mm 11.00 mm')
		expect(stepper('+10 mm, y')).toBeInTheDocument()
	})

	it('names the axis in the status line from axisNames', async () => {
		renderSubject({ axisNames: ['x', 'y'] })

		await tap('+10 mm, y')

		expect(statusLine()).toHaveTextContent('Moving y to 32.00 mm')
	})

	it.each([
		{ name: 'the smallest valid default', speeds: [80, Number.NaN, 0, -5, 30, 60], seed: 30 },
		{ name: 'empty', speeds: [], seed: 50 },
		{ name: 'all invalid', speeds: [0, -1, Number.POSITIVE_INFINITY], seed: 50 },
	])('seeds Speed at $seed when the default speeds are $name', ({ speeds, seed }) => {
		renderSubject({ defaultSpeedsMmPerSec: speeds })

		expect(screen.getByRole('spinbutton', { name: 'Speed' })).toHaveValue(seed)
	})

	it('holds the typed Speed over the seed', async () => {
		renderSubject({ defaultSpeedsMmPerSec: [30] })
		const speed = screen.getByRole('spinbutton', { name: 'Speed' })
		await user.clear(speed)
		await user.type(speed, '20')

		await tap('+10 mm, Axis 0')

		expect(mutationArgs()).toEqual([
			[
				[21, 22],
				[20, 20],
			],
		])
	})

	describe('an axis slider drag', () => {
		it('badges the axis with the dragged target', async () => {
			renderSubject()

			await dragAxis('Axis 1', '300')

			expect(axisBadge('Axis 1')).toHaveTextContent('300.00 mm')
		})

		it('sends nothing while the drag holds on', async () => {
			renderSubject()

			await dragAxis('Axis 1', '300')
			await waitOutDebounce()

			expect(mutationArgs()).toEqual([])
		})

		it('sends one MoveToPosition to the dragged target once the drag lets go', async () => {
			renderSubject()

			await dragAxis('Axis 1', '300')
			await fireEvent.change(axisSlider('Axis 1'))
			await waitOutDebounce()

			expect(mutationArgs()).toEqual([
				[
					[11, 300],
					[50, 50],
				],
			])
		})

		it('sends nothing for a drag that comes back to the read position', async () => {
			renderSubject()

			await dragAxis('Axis 1', '300')
			await dragAxis('Axis 1', '22')
			await fireEvent.change(axisSlider('Axis 1'))
			await waitOutDebounce()

			expect(mutationArgs()).toEqual([])
		})
	})

	describe('the position read just before a move', () => {
		async function jogUntilRead() {
			holdRefetches('getPosition')
			await tap('+10 mm, Axis 0')
		}

		it('sends another axis to where it is now, after something else moved it', async () => {
			renderSubject()
			await jogUntilRead()
			expect(mutationArgs()).toEqual([])

			stageQuery(GantryClient, 'getPosition', { data: [11, 200] })
			await refetchCall('getPosition').resolve()
			await settle()

			expect(mutationArgs()).toEqual([
				[
					[21, 200],
					[50, 50],
				],
			])
		})

		it('sends nothing when the jogged axis itself moved, and says to jog again', async () => {
			renderSubject()
			await jogUntilRead()

			stageQuery(GantryClient, 'getPosition', { data: [150, 22] })
			await refetchCall('getPosition').resolve()
			await settle()

			expect(mutationArgs()).toEqual([])
			await refetchCall('getPosition').resolve()
			await settle()
			expect(statusLine()).toHaveTextContent('Axis 0 moved, jog again')
		})

		it('sends nothing when the read fails', async () => {
			renderSubject()
			await jogUntilRead()

			await refetchCall('getPosition').reject(new Error('not responding'))
			await settle()

			expect(mutationArgs()).toEqual([])
		})

		it('sends nothing when Stop is pressed during the read', async () => {
			render(InWidgetsProvider, {
				props: {
					component: [Subject, Stop],
					props: { partID: 'test-part', resourceName: 'test-gantry' },
				},
			})

			await jogUntilRead()

			await user.click(screen.getByRole('button', { name: 'Stop' }))
			await refetchCall('getPosition').resolve()
			await settle()

			expect(mutationCalls().map((call) => call.method)).toEqual(['stop'])
		})
	})

	it('leaves the status line empty while idle', () => {
		renderSubject()

		expect(statusLine().textContent).toBe('')
	})

	it("shows the move error in the section's error indicator", async () => {
		renderSubject()
		await tap('+10 mm, Axis 0')

		await mutationCall('moveToPosition').reject(new Error('gantry refused to move'))
		await settle()

		expect(
			screen.getByRole('button', { name: 'Quick move: 1 error, show details' })
		).toBeInTheDocument()
	})
})

describe('Gantry QuickMove control in a 320 px pane', () => {
	it('does not scroll horizontally with three axes and the longest status line showing', async () => {
		stageQuery(GantryClient, 'getPosition', { data: [412.5, 86, 1234.56] })
		stageQuery(GantryClient, 'getLengths', { data: [1000, 600, 1500] })
		const { pane, root } = await renderInPane(Subject)
		expect(screen.getAllByRole('button', { name: /^[−+]10 mm, Axis \d$/u })).toHaveLength(6)
		const user = userEvent.setup()

		await user.click(stepper('+10 mm, Axis 2'))

		await expect
			.poll(() => statusLine().textContent, { message: 'the move, sent once its debounce ends' })
			.toBe('Moving Axis 2 to 1244.56 mm')

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})

	it('starts the Step and Speed controls at one label column edge', async () => {
		stageQuery(GantryClient, 'getPosition', { data: [11, 22] })
		stageQuery(GantryClient, 'getLengths', { data: [1000, 600] })
		await renderInPane(Subject)

		const controlLefts = [
			screen.getByRole('combobox', { name: 'Step' }),
			screen.getByRole('spinbutton', { name: 'Speed' }),
		].map((control) => {
			const cell = control.closest('.field-row')?.lastElementChild
			if (!cell)
				throw new Error(`${control.getAttribute('role') ?? 'control'} sits in no field row`)

			return Math.round(cell.getBoundingClientRect().left)
		})

		expect(new Set(controlLefts).size, `control cell left edges: ${controlLefts.join(', ')}`).toBe(
			1
		)
	})
})
