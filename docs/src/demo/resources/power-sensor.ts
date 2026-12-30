import type { PowerSensorService } from '@viamrobotics/sdk/dist/gen/component/powersensor/v1/powersensor_connect'

import { defineDemoResource } from '../demo-resource'

/** How often the drift timer advances the tick, in milliseconds. Faster than the 1 s poll, so consecutive polls differ. */
const TICK_PERIOD_MS = 250

const VOLTAGE_CENTER_V = 12
const VOLTAGE_SWING_V = 0.6
const VOLTAGE_RADIANS_PER_TICK = 0.7

const CURRENT_CENTER_A = 1.5
const CURRENT_SWING_A = 0.4
const CURRENT_RADIANS_PER_TICK = 0.5

const BATTERY_CENTER_PERCENT = 75
const BATTERY_SWING_PERCENT = 15
const BATTERY_RADIANS_PER_TICK = 0.3

/** The voltage at a tick, in volts. */
function voltageAt(tick: number): number {
	return VOLTAGE_CENTER_V + VOLTAGE_SWING_V * Math.sin(tick * VOLTAGE_RADIANS_PER_TICK)
}

/** The current at a tick, in amps. */
function currentAt(tick: number): number {
	return CURRENT_CENTER_A + CURRENT_SWING_A * Math.cos(tick * CURRENT_RADIANS_PER_TICK)
}

/** The battery level at a tick, as a percent from 0 to 100. */
function batteryAt(tick: number): number {
	return BATTERY_CENTER_PERCENT + BATTERY_SWING_PERCENT * Math.sin(tick * BATTERY_RADIANS_PER_TICK)
}

/** The battery charges while its level rises, which is where the sine's slope is positive. */
function isChargingAt(tick: number): boolean {
	return Math.cos(tick * BATTERY_RADIANS_PER_TICK) > 0
}

/**
 * The demo DC power sensor. Voltage, current, power, and battery level drift on one interval timer
 * that starts on the first read, so a polling widget has a changing value to draw.
 */
export const demoResource = defineDemoResource<typeof PowerSensorService>({
	type: 'component',
	subtype: 'power_sensor',
	service: 'viam.component.powersensor.v1.PowerSensorService',
	create: () => {
		let tick = 0
		let timer: ReturnType<typeof setInterval> | undefined

		function startTimer(): void {
			timer ??= setInterval(() => {
				tick += 1
			}, TICK_PERIOD_MS)
		}

		function stopTimer(): void {
			if (timer !== undefined) {
				clearInterval(timer)
				timer = undefined
			}
		}

		function powerAt(atTick: number): number {
			return voltageAt(atTick) * currentAt(atTick)
		}

		return {
			handlers: {
				getVoltage: () => {
					startTimer()
					return { volts: voltageAt(tick), isAc: false }
				},
				getCurrent: () => {
					startTimer()
					return { amperes: currentAt(tick), isAc: false }
				},
				getPower: () => {
					startTimer()
					return { watts: powerAt(tick) }
				},
				getBatteryPercent: () => {
					startTimer()
					return { percent: batteryAt(tick), isCharging: isChargingAt(tick) }
				},
				getProperties: () => {
					startTimer()
					return { isBatteryPercentSupported: true, isChargingSupported: true }
				},
				getReadings: () => {
					startTimer()
					return {
						readings: {
							volts: { kind: { case: 'numberValue', value: voltageAt(tick) } },
							amps: { kind: { case: 'numberValue', value: currentAt(tick) } },
							watts: { kind: { case: 'numberValue', value: powerAt(tick) } },
						},
					}
				},
			},
			dispose: stopTimer,
		}
	},
})
