import { BoardClient } from '@viamrobotics/sdk'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { demoResourceName } from '../demo-identity'
import { createDemoMachine, type DemoMachine } from '../demo-machine'

const TICK_STREAM_PERIOD_MS = 500
/** The interrupt counter's timer plus one open tick stream's timer. */
const OPEN_TIMER_COUNT = 2
const DUTY_CYCLE_PRECISION_DIGITS = 5

interface StreamedTick {
	pinName: string
	high: boolean
	time: number
}

describe('demo board', () => {
	let machine: DemoMachine | undefined

	beforeEach(() => {
		vi.useFakeTimers()
	})

	afterEach(() => {
		machine?.dispose()
		machine = undefined
		vi.useRealTimers()
	})

	function demoBoard() {
		machine = createDemoMachine()
		return new BoardClient(machine.client, demoResourceName('board'))
	}

	it('reads back each pin level it was set to', async () => {
		const board = demoBoard()

		await board.setGPIO('7', false)
		await board.setGPIO('8', true)

		await expect(board.getGPIO('7')).resolves.toBe(false)
		await expect(board.getGPIO('8')).resolves.toBe(true)
	})

	it('reads back each pin duty cycle and frequency it was set to', async () => {
		const board = demoBoard()

		await board.setPWM('7', 0.4)
		await board.setPWMFrequency('7', 2000)
		await board.setPWM('8', 0.9)
		await board.setPWMFrequency('8', 50)

		await expect(board.getPWM('7')).resolves.toBeCloseTo(0.4, DUTY_CYCLE_PRECISION_DIGITS)
		await expect(board.getPWMFrequency('7')).resolves.toBe(2000)
		await expect(board.getPWM('8')).resolves.toBeCloseTo(0.9, DUTY_CYCLE_PRECISION_DIGITS)
		await expect(board.getPWMFrequency('8')).resolves.toBe(50)
	})

	it('holds no timer before the first interrupt read', async () => {
		const board = demoBoard()

		await board.setGPIO('7', true)
		await board.getPWM('7')
		await board.readAnalogReader('a1')

		expect(vi.getTimerCount()).toBe(0)
	})

	it('streams ticks for the requested names until the signal aborts', async () => {
		const board = demoBoard()
		const controller = new AbortController()
		const ticks: StreamedTick[] = []

		const stream = board.streamTicks(['d1', 'd2'], ticks, {}, { signal: controller.signal })
		const settled = stream.then(
			() => 'ended',
			() => 'aborted'
		)
		await vi.advanceTimersByTimeAsync(TICK_STREAM_PERIOD_MS * 2)
		controller.abort()
		await vi.advanceTimersByTimeAsync(TICK_STREAM_PERIOD_MS * 2)

		await expect(settled).resolves.toBe('aborted')
		expect(ticks.map(({ pinName, high }) => [pinName, high])).toEqual([
			['d1', true],
			['d2', true],
			['d1', false],
			['d2', false],
		])
		expect(vi.getTimerCount()).toBe(0)
	})

	it('clears every timer and ends open streams on dispose', async () => {
		const board = demoBoard()
		const ticks: StreamedTick[] = []
		await board.getDigitalInterruptValue('d1')
		const stream = board.streamTicks(['d1'], ticks)
		await vi.advanceTimersByTimeAsync(TICK_STREAM_PERIOD_MS)
		expect(vi.getTimerCount()).toBe(OPEN_TIMER_COUNT)

		machine?.dispose()

		await expect(stream).resolves.toBeUndefined()
		expect(vi.getTimerCount()).toBe(0)
	})
})
