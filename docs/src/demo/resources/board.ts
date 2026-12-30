import type { BoardService } from '@viamrobotics/sdk/dist/gen/component/board/v1/board_connect'

import { defineDemoResource } from '../demo-resource'

/** What one pin remembers, so each read returns the last write. */
interface PinState {
	isHigh: boolean
	/** The PWM duty cycle as a fraction from 0 to 1. */
	dutyCycleFraction: number
	frequencyHz: bigint
}

/** One analog reading, in converter counts. */
interface AnalogReading {
	value: number
	minRange: number
	maxRange: number
	stepSize: number
}

const UNWRITTEN_PIN: PinState = { isHigh: false, dutyCycleFraction: 0, frequencyHz: 0n }

/** The pins the demo board starts with. Any other pin name starts as `UNWRITTEN_PIN`. */
const DECLARED_PINS: ReadonlyMap<string, PinState> = new Map([
	['7', { isHigh: true, dutyCycleFraction: 0.25, frequencyHz: 500n }],
	['8', { isHigh: false, dutyCycleFraction: 0.75, frequencyHz: 1000n }],
])

const ANALOG_MIN_COUNT = 0
// A 12-bit converter, so the reading and its range share one integer scale, as `value` is an int32.
const ANALOG_MAX_COUNT = 4095
const ANALOG_STEP_COUNT = 1

/** The count an analog reader the board does not declare reports, the bottom of the range. */
const UNDECLARED_ANALOG_COUNT = ANALOG_MIN_COUNT

/** The analog readers the demo board declares, by name, with the count each reads. */
const DECLARED_ANALOG_COUNTS: ReadonlyMap<string, number> = new Map([['a1', 2048]])

/** The digital interrupts the demo board declares. They count from the first interrupt read. */
const DECLARED_INTERRUPTS = ['d1']

/** How often every read interrupt's count grows by one, in milliseconds. */
const INTERRUPT_PERIOD_MS = 250

/** How often a tick stream sends one tick per requested name, in milliseconds. */
const TICK_STREAM_PERIOD_MS = 500

const NANOSECONDS_PER_MILLISECOND = 1_000_000n

function analogReading(name: string): AnalogReading {
	return {
		value: DECLARED_ANALOG_COUNTS.get(name) ?? UNDECLARED_ANALOG_COUNT,
		minRange: ANALOG_MIN_COUNT,
		maxRange: ANALOG_MAX_COUNT,
		stepSize: ANALOG_STEP_COUNT,
	}
}

function nowNanoseconds(): bigint {
	return BigInt(Date.now()) * NANOSECONDS_PER_MILLISECOND
}

/**
 * Waits one tick-stream period.
 *
 * @returns `false` when the signal aborts first, so the stream ends.
 */
function waitForStreamTick(signal: AbortSignal): Promise<boolean> {
	return new Promise((resolve) => {
		if (signal.aborted) {
			resolve(false)
			return
		}
		const timeout = setTimeout(() => {
			signal.removeEventListener('abort', onAbort)
			resolve(true)
		}, TICK_STREAM_PERIOD_MS)
		function onAbort(): void {
			clearTimeout(timeout)
			resolve(false)
		}
		signal.addEventListener('abort', onAbort, { once: true })
	})
}

/**
 * The demo board. It answers any pin, analog reader, or interrupt name, since names come from
 * what a person types. Each pin keeps its level, duty cycle, and frequency. Interrupt counts grow
 * on one interval timer that starts on the first interrupt read. Each tick stream sends a tick
 * per name, alternating high and low, until the caller aborts or the machine is disposed.
 */
export const demoResource = defineDemoResource<typeof BoardService>({
	type: 'component',
	subtype: 'board',
	service: 'viam.component.board.v1.BoardService',
	create: () => {
		const pins = new Map<string, PinState>()
		const interruptCounts = new Map<string, bigint>(DECLARED_INTERRUPTS.map((name) => [name, 0n]))
		let interruptTimer: ReturnType<typeof setInterval> | undefined
		// Aborting it ends every open tick stream.
		const disposal = new AbortController()

		function pinState(pin: string): PinState {
			const known = pins.get(pin)
			if (known !== undefined) {
				return known
			}
			const created = { ...(DECLARED_PINS.get(pin) ?? UNWRITTEN_PIN) }
			pins.set(pin, created)
			return created
		}

		function countInterrupts(): void {
			for (const [name, count] of interruptCounts) {
				interruptCounts.set(name, count + 1n)
			}
		}

		function startInterruptTimer(): void {
			interruptTimer ??= setInterval(countInterrupts, INTERRUPT_PERIOD_MS)
		}

		function readInterrupt(name: string): bigint {
			const count = interruptCounts.get(name)
			if (count !== undefined) {
				return count
			}
			interruptCounts.set(name, 0n)
			return 0n
		}

		function dispose(): void {
			clearInterval(interruptTimer)
			interruptTimer = undefined
			disposal.abort()
		}

		return {
			handlers: {
				setGPIO: (request) => {
					pinState(request.pin).isHigh = request.high
					return {}
				},
				getGPIO: (request) => ({ high: pinState(request.pin).isHigh }),
				setPWM: (request) => {
					pinState(request.pin).dutyCycleFraction = request.dutyCyclePct
					return {}
				},
				pWM: (request) => ({ dutyCyclePct: pinState(request.pin).dutyCycleFraction }),
				setPWMFrequency: (request) => {
					pinState(request.pin).frequencyHz = request.frequencyHz
					return {}
				},
				pWMFrequency: (request) => ({ frequencyHz: pinState(request.pin).frequencyHz }),
				readAnalogReader: (request) => analogReading(request.analogReaderName),
				writeAnalog: () => ({}),
				getDigitalInterruptValue: (request) => {
					startInterruptTimer()
					return { value: readInterrupt(request.digitalInterruptName) }
				},
				setPowerMode: () => ({}),
				streamTicks: async function* (request, context) {
					const signal = AbortSignal.any([context.signal, disposal.signal])
					let isHigh = true
					while (await waitForStreamTick(signal)) {
						const time = nowNanoseconds()
						for (const pinName of request.pinNames) {
							yield { pinName, high: isHigh, time }
						}
						isHigh = !isHigh
					}
				},
			},
			dispose,
		}
	},
})
