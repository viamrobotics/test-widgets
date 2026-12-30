import { EncoderPositionType } from '@viamrobotics/sdk'
import type { EncoderService } from '@viamrobotics/sdk/dist/gen/component/encoder/v1/encoder_connect'

import { defineDemoResource } from '../demo-resource'

/** How often the drift timer advances the raw count, in milliseconds. */
const TICK_PERIOD_MS = 250

/** The raw count each timer tick adds. */
const COUNT_PER_TIMER_TICK = 20

/** The raw count in one full rotation, so ticks and degrees describe the same position. */
const TICKS_PER_ROTATION = 400

const DEGREES_PER_ROTATION = 360

function ticksToDegrees(ticks: number): number {
	return (ticks / TICKS_PER_ROTATION) * DEGREES_PER_ROTATION
}

/**
 * The demo encoder. One interval timer starts on the first position read and advances a raw count,
 * so a reading is a pure function of the ticks since the last `ResetPosition`. Degrees are not
 * wrapped at one rotation, which keeps the reading rising.
 */
export const demoResource = defineDemoResource<typeof EncoderService>({
	type: 'component',
	subtype: 'encoder',
	service: 'viam.component.encoder.v1.EncoderService',
	create: () => {
		let rawCount = 0
		let zeroCount = 0
		let timer: ReturnType<typeof setInterval> | undefined

		function clearTimer(): void {
			if (timer !== undefined) {
				clearInterval(timer)
				timer = undefined
			}
		}

		function startTimer(): void {
			if (timer === undefined) {
				timer = setInterval(() => {
					rawCount += COUNT_PER_TIMER_TICK
				}, TICK_PERIOD_MS)
			}
		}

		return {
			handlers: {
				getProperties: () => ({ ticksCountSupported: true, angleDegreesSupported: true }),
				getPosition: (request) => {
					startTimer()
					const ticks = rawCount - zeroCount
					if (request.positionType === EncoderPositionType.ANGLE_DEGREES) {
						return { value: ticksToDegrees(ticks), positionType: EncoderPositionType.ANGLE_DEGREES }
					}
					return { value: ticks, positionType: EncoderPositionType.TICKS_COUNT }
				},
				resetPosition: () => {
					zeroCount = rawCount
					return {}
				},
			},
			dispose: clearTimer,
		}
	},
})
