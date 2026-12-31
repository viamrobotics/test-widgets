import { fireEvent, render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { ServoClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import { expectHeldBack } from '#lib/components/__tests__/fixtures/expect-held-back.js'
import { settle } from '#lib/components/__tests__/fixtures/fake-timers.js'
import { waitOutDebounce } from '#lib/components/__tests__/fixtures/jog-queue-timers.js'
import { statusLine, statusText } from '#lib/components/__tests__/fixtures/locators.js'
import {
	mutationArgs,
	mutationCall,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { DEFAULT_JOG_QUEUE_TIMING } from '#lib/components/useJogQueue.svelte.js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Move from '../MoveWidget.svelte'
import Subject from '../QuickMoveWidget.svelte'
import { increase } from './fixtures/servo-fields'

let user: ReturnType<typeof userEvent.setup>

function renderSubject(props: Partial<Parameters<typeof render<typeof Subject>>[1]> = {}) {
	render(InWidgetsProvider, {
		props: {
			component: Subject,
			props: { partID: 'test-part', resourceName: 'test-servo', ...props },
		},
	})
}

function decrease() {
	return screen.getByRole('button', { name: /^−5°,/u })
}

function positionBadge() {
	return within(screen.getByRole('group', { name: 'Position' })).getByTestId('jog-move')
}

function slider() {
	return screen.getByRole('slider', { name: 'Position' })
}

async function dragTo(value: string) {
	await fireEvent.input(slider(), { target: { value } })
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Servo Quick move widget', () => {
	beforeEach(() => {
		vi.useFakeTimers()
		user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
		stageQuery(ServoClient, 'getPosition', { data: 45 })
	})

	afterEach(() => {
		vi.useRealTimers()
	})

	it.each([
		{ label: '+5°', stepper: increase, range: {}, expected: 50 },
		{ label: '−5°', stepper: decrease, range: {}, expected: 40 },
		{ label: '+5°', stepper: increase, range: { minDegrees: 44, maxDegrees: 47 }, expected: 47 },
		{ label: '−5°', stepper: decrease, range: { minDegrees: 44, maxDegrees: 47 }, expected: 44 },
	])(
		'sends one Move to $expected when $label is pressed with the range $range',
		async ({ stepper, range, expected }) => {
			renderSubject(range)

			await user.click(stepper())
			await waitOutDebounce()

			expect(mutationArgs()).toEqual([[expected]])
		}
	)

	it('adds quick presses into one Move', async () => {
		renderSubject()

		await user.click(increase())
		await user.click(increase())
		await user.click(increase())
		await waitOutDebounce()

		expect(mutationArgs()).toEqual([[60]])
	})

	it('badges the queued target and sends nothing until the presses go quiet', async () => {
		renderSubject()

		await user.click(increase())
		await user.click(increase())

		expect(positionBadge()).toHaveTextContent('55 °')
		expect(mutationArgs()).toEqual([])
	})

	it('keeps adding while a stepper is held and sends the total once after release', async () => {
		renderSubject()

		await user.pointer({ target: increase(), keys: '[MouseLeft>]' })
		await vi.advanceTimersByTimeAsync(
			DEFAULT_JOG_QUEUE_TIMING.holdRepeatDelayMs + 2 * DEFAULT_JOG_QUEUE_TIMING.holdRepeatIntervalMs
		)

		await user.pointer({ keys: '[/MouseLeft]' })
		await waitOutDebounce()

		expect(mutationArgs()).toEqual([[60]])
	})

	describe('a position slider drag', () => {
		it('badges the dragged target rounded to whole degrees', async () => {
			renderSubject()

			await dragTo('72.6')

			expect(positionBadge()).toHaveTextContent('73 °')
		})

		it('sends nothing while the drag holds on', async () => {
			renderSubject()

			await dragTo('72.6')
			await waitOutDebounce()

			expect(mutationArgs()).toEqual([])
		})

		it('sends one Move to the whole-degree target once the drag lets go', async () => {
			renderSubject()

			await dragTo('72.6')
			await fireEvent.change(slider())
			await waitOutDebounce()

			expect(mutationArgs()).toEqual([[73]])
		})
	})

	it('steps by the chosen Step', async () => {
		renderSubject()

		await user.click(screen.getByRole('combobox', { name: 'Step' }))
		await user.click(screen.getByRole('option', { name: '10°' }))
		await user.click(screen.getByRole('button', { name: /^−10°,/u }))
		await waitOutDebounce()

		expect(mutationArgs()).toEqual([[35]])
	})

	it('draws a fractional read position unrounded', () => {
		stageQuery(ServoClient, 'getPosition', { data: 45.5 })

		renderSubject()

		expect(screen.getByRole('group', { name: 'Position' }).textContent).toContain('45.5')
	})

	it('holds the stepper back with why before the first read, and sends nothing', async () => {
		stageQuery(ServoClient, 'getPosition', { error: new Error('servo position unavailable') })
		renderSubject()

		await user.click(increase())
		await waitOutDebounce()

		expect(increase()).toHaveAccessibleDescription('Waiting for the first position read.')
		expect(mutationArgs()).toEqual([])
	})

	describe('after a read fails', () => {
		it('holds the stepper back with the reason, and sends nothing', async () => {
			stageQuery(ServoClient, 'getPosition', { data: 45, error: new Error('unreachable') })
			renderSubject()

			await user.click(increase())
			await waitOutDebounce()

			expectHeldBack(increase(), "Can't read the servo's position.")
			expect(mutationArgs()).toEqual([])
		})

		it('does not add a later step to a drag that was let go while the read failed', async () => {
			renderSubject()
			await dragTo('120')
			stageQuery(ServoClient, 'getPosition', { data: 45, error: new Error('unreachable') })
			await settle()
			await fireEvent.change(slider())
			await waitOutDebounce()

			stageQuery(ServoClient, 'getPosition', { data: 45 })
			await settle()
			await user.click(increase())
			await waitOutDebounce()

			expect(mutationArgs()).toEqual([[50]])
		})

		it('fails a step that was already queued, and sends nothing', async () => {
			renderSubject()
			await user.click(increase())

			stageQuery(ServoClient, 'getPosition', { data: 45, error: new Error('unreachable') })
			await waitOutDebounce()

			expect(statusLine()).toHaveTextContent('Move failed')
			expect(mutationArgs()).toEqual([])
		})
	})

	it('names the move in flight on the status line', async () => {
		renderSubject()

		await user.click(increase())
		await waitOutDebounce()

		expect(statusLine()).toHaveTextContent('Moving to 50°')
	})

	it('writes "Move failed" to the status line when the move fails', async () => {
		renderSubject()
		await user.click(increase())
		await waitOutDebounce()

		await mutationCall('move').reject(new Error('servo refused to move'))
		await settle()

		expect(statusText()).toBe('Move failed')
		expect(statusLine()).toHaveClass('text-danger-dark')
	})

	it('says on the row that a jog was not sent when another widget moved the servo first', async () => {
		render(InWidgetsProvider, {
			props: {
				component: [Subject, Move],
				props: { partID: 'test-part', resourceName: 'test-servo' },
			},
		})

		await user.click(increase())
		await user.click(screen.getByRole('button', { name: 'Execute' }))
		await waitOutDebounce()

		expect(screen.getByTestId('jog-notice')).toHaveTextContent(
			'Not sent. The servo was already moving.'
		)
		expect(screen.queryByTestId('jog-move')).not.toBeInTheDocument()
		expect(mutationArgs()).toEqual([[45]])
	})

	it('replaces "Move failed" with the next move once it is sent', async () => {
		renderSubject()
		await user.click(increase())
		await waitOutDebounce()
		await mutationCall('move').reject(new Error('servo refused to move'))
		await settle()

		await user.click(increase())
		await waitOutDebounce()

		expect(statusLine()).toHaveTextContent('Moving to 50°')
		expect(statusLine()).not.toHaveClass('text-danger-dark')
	})

	it("shows the move error in the section's error indicator", async () => {
		renderSubject()
		await user.click(increase())
		await waitOutDebounce()

		await mutationCall('move').reject(new Error('servo refused to move'))
		await settle()
		await fireEvent.click(screen.getByRole('button', { name: 'Quick move: 1 error, show details' }))

		expect(screen.getByText(/servo refused to move/iu)).toBeInTheDocument()
	})

	it("shows the position error in the section's error indicator", async () => {
		stageQuery(ServoClient, 'getPosition', { error: new Error('servo position unavailable') })

		renderSubject()
		await fireEvent.click(screen.getByRole('button', { name: 'Quick move: 1 error, show details' }))

		expect(screen.getByText(/servo position unavailable/iu)).toBeInTheDocument()
	})
})

describe('Servo Quick move widget in a pane', () => {
	it('does not scroll horizontally', async () => {
		stageQuery(ServoClient, 'getPosition', { data: 359.987_65 })

		const { pane, root } = await renderInPane(Subject, { resourceName: 'test-servo' })

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
