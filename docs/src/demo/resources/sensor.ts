import type { PartialMessage, Value } from '@bufbuild/protobuf'
import type { SensorService } from '@viamrobotics/sdk/dist/gen/component/sensor/v1/sensor_connect'

import { defineDemoResource } from '../demo-resource'

/** How often the drift timer advances the tick counter, in milliseconds. */
const TICK_PERIOD_MS = 250

const BASE_TEMPERATURE_CELSIUS = 21
const TEMPERATURE_SWING_CELSIUS = 3
const TEMPERATURE_RADIANS_PER_TICK = 0.3

const BASE_HUMIDITY_PERCENT = 45
const HUMIDITY_PERCENT_PER_TICK = 0.5
const HUMIDITY_CYCLE_TICKS = 20

const BASE_PRESSURE_HPA = 1013
const PRESSURE_HPA_PER_TICK = 0.1
const PRESSURE_CYCLE_TICKS = 7

function numberValue(value: number): PartialMessage<Value> {
	return { kind: { case: 'numberValue', value } }
}

function stringValue(value: string): PartialMessage<Value> {
	return { kind: { case: 'stringValue', value } }
}

/**
 * The demo sensor. One interval timer starts on the first read and advances a tick counter, and
 * every reading is a pure function of that count, so two machines read the same values at the same
 * tick. `model` holds still.
 */
export const demoResource = defineDemoResource<typeof SensorService>({
	type: 'component',
	subtype: 'sensor',
	service: 'viam.component.sensor.v1.SensorService',
	create: () => {
		let tickCount = 0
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
					tickCount += 1
				}, TICK_PERIOD_MS)
			}
		}

		return {
			handlers: {
				getReadings: () => {
					startTimer()
					return {
						readings: {
							temperature_celsius: numberValue(
								BASE_TEMPERATURE_CELSIUS +
									TEMPERATURE_SWING_CELSIUS * Math.sin(tickCount * TEMPERATURE_RADIANS_PER_TICK)
							),
							humidity_percent: numberValue(
								BASE_HUMIDITY_PERCENT +
									HUMIDITY_PERCENT_PER_TICK * (tickCount % HUMIDITY_CYCLE_TICKS)
							),
							pressure_hpa: numberValue(
								BASE_PRESSURE_HPA + PRESSURE_HPA_PER_TICK * (tickCount % PRESSURE_CYCLE_TICKS)
							),
							model: stringValue('demo-environment-sensor'),
						},
					}
				},
			},
			dispose: clearTimer,
		}
	},
})
