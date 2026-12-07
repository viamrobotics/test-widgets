import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { ServoClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import { waitOutDebounce } from '#lib/components/__tests__/fixtures/jog-queue-timers.js'
import { executeButton, stopButton } from '#lib/components/__tests__/fixtures/locators.js'
import {
	mutationCall,
	mutationCalls,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { tick } from 'svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import MoveToControl from '../MoveToControl.svelte'
import MoveWidget from '../MoveWidget.svelte'
import QuickMoveWidget from '../QuickMoveWidget.svelte'
import StopWidget from '../StopWidget.svelte'
import { angleField, increase, maxField } from './fixtures/servo-fields'

const props = { partID: 'test-part', resourceName: 'test-servo' }

function isHeldBack(button: () => HTMLElement) {
	return () => button().getAttribute('aria-disabled')
}

async function step() {
	await userEvent.click(increase())
	await waitOutDebounce()
}

async function stepAndSettle(outcome: 'resolve' | 'reject' = 'resolve') {
	await step()
	await (outcome === 'resolve'
		? mutationCall('move').resolve()
		: mutationCall('move').reject(new Error('servo refused to move')))

	await vi.advanceTimersByTimeAsync(0)
	await tick()
}

function moveCalls() {
	return mutationCalls()
		.filter((call) => call.method === 'move')
		.map((call) => call.args)
}

async function typeAngle(angle: string) {
	await userEvent.clear(angleField())
	await userEvent.type(angleField(), `${angle}{Tab}`)
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Servo widgets sharing one WidgetsProvider', () => {
	beforeEach(() => {
		vi.useFakeTimers({ shouldAdvanceTime: true })
		stageQuery(ServoClient, 'getPosition', { data: 45 })
	})

	afterEach(() => {
		vi.useRealTimers()
	})

	describe('stepping before the position is read again', () => {
		it('starts the second step from the angle the first one commanded', async () => {
			render(InWidgetsProvider, { props: { component: QuickMoveWidget, props } })
			await stepAndSettle()

			await step()

			expect(moveCalls()).toEqual([[50], [55]])
		})

		it('starts from the read position after a move that failed', async () => {
			render(InWidgetsProvider, { props: { component: QuickMoveWidget, props } })
			await stepAndSettle('reject')

			await step()

			expect(moveCalls()).toEqual([[50], [50]])
		})

		it('starts from the read position after Stop', async () => {
			render(InWidgetsProvider, {
				props: { component: [QuickMoveWidget, StopWidget], props },
			})

			await stepAndSettle()
			await fireEvent.click(stopButton())

			await step()

			expect(moveCalls()).toEqual([[50], [50]])
		})

		it("starts from the angle Move's Execute commanded", async () => {
			render(InWidgetsProvider, {
				props: { component: [MoveWidget, QuickMoveWidget], props },
			})

			await typeAngle('90')
			await userEvent.click(executeButton())
			await expect.poll(isHeldBack(increase), { message: 'stepper while moving' }).toBe('true')
			await mutationCall('move').resolve()
			await expect.poll(isHeldBack(increase), { message: 'stepper after the move' }).toBeNull()

			await step()

			expect(moveCalls()).toEqual([[90], [95]])
		})

		it("starts from the angle Move to's release commanded", async () => {
			render(InWidgetsProvider, {
				props: { component: [MoveToControl, QuickMoveWidget], props },
			})

			await fireEvent.change(screen.getByRole('slider', { name: 'Move to' }), {
				target: { value: '100' },
			})

			await mutationCall('move').resolve()
			await expect.poll(isHeldBack(increase), { message: 'stepper after the move' }).toBeNull()

			await step()

			expect(moveCalls()).toEqual([[100], [105]])
		})
	})

	it('steps from the read position once the servo was read at its commanded angle and then moved', async () => {
		render(InWidgetsProvider, { props: { component: QuickMoveWidget, props } })
		await stepAndSettle()
		stageQuery(ServoClient, 'getPosition', { data: 50 })
		await tick()
		stageQuery(ServoClient, 'getPosition', { data: 20 })
		await tick()

		await step()

		expect(moveCalls()).toEqual([[50], [25]])
	})

	it('drops a QuickMove target not yet sent when Stop is pressed', async () => {
		render(InWidgetsProvider, {
			props: { component: [QuickMoveWidget, StopWidget], props },
		})

		await userEvent.click(increase())

		await fireEvent.click(stopButton())
		await waitOutDebounce()

		expect(moveCalls()).toEqual([])
	})

	it('holds QuickMove back while Move is in flight', async () => {
		render(InWidgetsProvider, {
			props: { component: [MoveWidget, QuickMoveWidget], props },
		})

		await fireEvent.click(executeButton())

		await expect
			.poll(isHeldBack(increase), { message: 'stepper while Move is in flight' })
			.toBe('true')

		expect(executeButton()).toBeDisabled()
		expect(moveCalls()).toEqual([[45]])
	})

	it('sends Stop while a move is in flight', async () => {
		render(InWidgetsProvider, {
			props: { component: [MoveWidget, StopWidget], props },
		})

		await fireEvent.click(executeButton())
		await expect
			.poll(isHeldBack(executeButton), { message: 'Execute while Move is in flight' })
			.toBe('true')

		await fireEvent.click(stopButton())

		expect(mutationCall('stop').args).toEqual([])
	})

	it('enables the other widget again once the move settles', async () => {
		render(InWidgetsProvider, { props: { component: [MoveWidget, QuickMoveWidget], props } })
		await fireEvent.click(executeButton())
		await expect.poll(isHeldBack(executeButton), { message: 'Execute while moving' }).toBe('true')

		await mutationCall('move').resolve()

		await expect.poll(isHeldBack(executeButton), { message: 'Execute after the move' }).toBeNull()
		expect(increase()).not.toHaveAttribute('aria-disabled')
	})

	it('does not share a move in flight with another servo on the same provider', async () => {
		render(InWidgetsProvider, {
			props: {
				component: [
					{ component: MoveWidget, props: { partID: 'test-part', resourceName: 'servo-a' } },
					{ component: QuickMoveWidget, props: { partID: 'test-part', resourceName: 'servo-b' } },
				],
				props,
			},
		})

		await fireEvent.click(executeButton())

		await expect
			.poll(isHeldBack(executeButton), { message: 'servo-a Execute while moving' })
			.toBe('true')
		expect(mutationCall('move')).toMatchObject({ name: 'servo-a' })
		expect(increase()).not.toHaveAttribute('aria-disabled')
	})

	describe('with the Move to control', () => {
		it("holds Move's Execute back while a Move to move is in flight", async () => {
			render(InWidgetsProvider, {
				props: { component: [MoveWidget, MoveToControl], props },
			})

			expect(executeButton()).not.toHaveAttribute('aria-disabled')

			await fireEvent.change(screen.getByRole('slider', { name: 'Move to' }), {
				target: { value: '100' },
			})

			await expect
				.poll(isHeldBack(executeButton), { message: 'Execute while Move to moves' })
				.toBe('true')

			expect(moveCalls()).toEqual([[100]])

			await mutationCall('move').resolve()

			await expect.poll(isHeldBack(executeButton), { message: 'Execute after the move' }).toBeNull()
		})

		it("raises Move's highest angle when Move to's Max passes 180", async () => {
			render(InWidgetsProvider, {
				props: { component: [MoveWidget, MoveToControl], props },
			})

			await userEvent.clear(maxField())
			await userEvent.type(maxField(), '250{Tab}')

			await typeAngle('200')

			expect(angleField()).toHaveValue(200)
		})

		it("caps QuickMove's step at the Max lowered in Move to", async () => {
			render(InWidgetsProvider, {
				props: { component: [MoveToControl, QuickMoveWidget], props },
			})

			await userEvent.clear(maxField())
			await userEvent.type(maxField(), '47{Tab}')

			await step()

			expect(moveCalls()).toEqual([[47]])
		})
	})
})
