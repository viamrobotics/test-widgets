import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { ServoClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/__fixtures__/InWidgetsProvider.svelte'
import {
	mutationCall,
	mutationCalls,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { DEFAULT_JOG_QUEUE_TIMING } from '#lib/components/useJogQueue.svelte.js'
import { tick } from 'svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import MoveToControl from '../MoveToControl.svelte'
import MoveWidget from '../MoveWidget.svelte'
import QuickMoveWidget from '../QuickMoveWidget.svelte'
import StopWidget from '../StopWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const PROPS = { partID: 'test-part', resourceName: 'test-servo' }

const stepper = () => screen.getByRole('button', { name: /^\+5°,/u })
const execute = () => screen.getByRole('button', { name: /execute/iu })
const stop = () => screen.getByRole('button', { name: /^stop$/iu })
const maxField = () => screen.getByRole('spinbutton', { name: 'Max' })
const angleField = () => screen.getByRole('spinbutton', { name: /desired angle/iu })

const isHeldBack = (button: () => HTMLElement) => () => button().getAttribute('aria-disabled')

const waitOutDebounce = async () => {
	await vi.advanceTimersByTimeAsync(DEFAULT_JOG_QUEUE_TIMING.sendDebounceMs)
	await tick()
}

const step = async () => {
	await userEvent.click(stepper())
	await waitOutDebounce()
}

const stepAndSettle = async (outcome: 'resolve' | 'reject' = 'resolve') => {
	await step()
	await (outcome === 'resolve'
		? mutationCall('move').resolve()
		: mutationCall('move').reject(new Error('servo refused to move')))
	await vi.advanceTimersByTimeAsync(0)
	await tick()
}

const moveCalls = () =>
	mutationCalls()
		.filter((call) => call.method === 'move')
		.map((call) => call.args)

const typeAngle = async (angle: string) => {
	await userEvent.clear(angleField())
	await userEvent.type(angleField(), `${angle}{Tab}`)
}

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
			render(InWidgetsProvider, { props: { component: QuickMoveWidget, props: PROPS } })
			await stepAndSettle()

			await step()

			expect(moveCalls()).toEqual([[50], [55]])
		})

		it('starts from the read position after a move that failed', async () => {
			render(InWidgetsProvider, { props: { component: QuickMoveWidget, props: PROPS } })
			await stepAndSettle('reject')

			await step()

			expect(moveCalls()).toEqual([[50], [50]])
		})

		it('starts from the read position after Stop', async () => {
			render(InWidgetsProvider, {
				props: { component: [QuickMoveWidget, StopWidget], props: PROPS },
			})
			await stepAndSettle()
			await fireEvent.click(stop())

			await step()

			expect(moveCalls()).toEqual([[50], [50]])
		})

		it("starts from the angle Move's Execute commanded", async () => {
			render(InWidgetsProvider, {
				props: { component: [MoveWidget, QuickMoveWidget], props: PROPS },
			})
			await typeAngle('90')
			await userEvent.click(execute())
			await expect.poll(isHeldBack(stepper), { message: 'stepper while moving' }).toBe('true')
			await mutationCall('move').resolve()
			await expect.poll(isHeldBack(stepper), { message: 'stepper after the move' }).toBeNull()

			await step()

			expect(moveCalls()).toEqual([[90], [95]])
		})

		it("starts from the angle Move to's release commanded", async () => {
			render(InWidgetsProvider, {
				props: { component: [MoveToControl, QuickMoveWidget], props: PROPS },
			})
			await fireEvent.change(screen.getByRole('slider', { name: 'Move to' }), {
				target: { value: '100' },
			})
			await mutationCall('move').resolve()
			await expect.poll(isHeldBack(stepper), { message: 'stepper after the move' }).toBeNull()

			await step()

			expect(moveCalls()).toEqual([[100], [105]])
		})
	})

	it('steps from the read position once the servo was read at its commanded angle and then moved', async () => {
		render(InWidgetsProvider, { props: { component: QuickMoveWidget, props: PROPS } })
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
			props: { component: [QuickMoveWidget, StopWidget], props: PROPS },
		})
		await userEvent.click(stepper())

		await fireEvent.click(stop())
		await waitOutDebounce()

		expect(moveCalls()).toEqual([])
	})

	it('holds QuickMove back while Move is in flight', async () => {
		render(InWidgetsProvider, {
			props: { component: [MoveWidget, QuickMoveWidget], props: PROPS },
		})

		await fireEvent.click(execute())

		await expect
			.poll(isHeldBack(stepper), { message: 'stepper while Move is in flight' })
			.toBe('true')
		expect(execute()).toBeDisabled()
		expect(moveCalls()).toEqual([[45]])
	})

	it('sends Stop while a move is in flight', async () => {
		render(InWidgetsProvider, {
			props: { component: [MoveWidget, StopWidget], props: PROPS },
		})
		await fireEvent.click(execute())
		await expect
			.poll(isHeldBack(execute), { message: 'Execute while Move is in flight' })
			.toBe('true')

		await fireEvent.click(stop())

		expect(mutationCall('stop').args).toEqual([])
	})

	it('enables the other widget again once the move settles', async () => {
		render(InWidgetsProvider, { props: { component: [MoveWidget, QuickMoveWidget], props: PROPS } })
		await fireEvent.click(execute())
		await expect.poll(isHeldBack(execute), { message: 'Execute while moving' }).toBe('true')

		await mutationCall('move').resolve()

		await expect.poll(isHeldBack(execute), { message: 'Execute after the move' }).toBeNull()
		expect(stepper()).not.toHaveAttribute('aria-disabled')
	})

	it('does not share a move in flight with another servo on the same provider', async () => {
		render(InWidgetsProvider, {
			props: {
				component: [
					{ component: MoveWidget, props: { partID: 'test-part', resourceName: 'servo-a' } },
					{ component: QuickMoveWidget, props: { partID: 'test-part', resourceName: 'servo-b' } },
				],
				props: PROPS,
			},
		})

		await fireEvent.click(execute())

		await expect.poll(isHeldBack(execute), { message: 'servo-a Execute while moving' }).toBe('true')
		expect(mutationCall('move')).toMatchObject({ name: 'servo-a' })
		expect(stepper()).not.toHaveAttribute('aria-disabled')
	})

	describe('with the Move to control', () => {
		it("holds Move's Execute back while a Move to move is in flight", async () => {
			render(InWidgetsProvider, {
				props: { component: [MoveWidget, MoveToControl], props: PROPS },
			})
			expect(execute()).not.toHaveAttribute('aria-disabled')

			await fireEvent.change(screen.getByRole('slider', { name: 'Move to' }), {
				target: { value: '100' },
			})

			await expect
				.poll(isHeldBack(execute), { message: 'Execute while Move to moves' })
				.toBe('true')
			expect(moveCalls()).toEqual([[100]])

			await mutationCall('move').resolve()

			await expect.poll(isHeldBack(execute), { message: 'Execute after the move' }).toBeNull()
		})

		it("raises Move's highest angle when Move to's Max passes 180", async () => {
			render(InWidgetsProvider, {
				props: { component: [MoveWidget, MoveToControl], props: PROPS },
			})
			await userEvent.clear(maxField())
			await userEvent.type(maxField(), '250{Tab}')

			await typeAngle('200')

			expect(angleField()).toHaveValue(200)
		})

		it("caps QuickMove's step at the Max lowered in Move to", async () => {
			render(InWidgetsProvider, {
				props: { component: [MoveToControl, QuickMoveWidget], props: PROPS },
			})
			await userEvent.clear(maxField())
			await userEvent.type(maxField(), '47{Tab}')

			await step()

			expect(moveCalls()).toEqual([[47]])
		})
	})
})
