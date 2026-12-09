import type { MovementSensorService } from '@viamrobotics/sdk/dist/gen/component/movementsensor/v1/movementsensor_connect'

import { defineDemoResource } from '../demo-resource'

/** How often the drift timer advances the sensor along its loop, in milliseconds. */
const TICK_PERIOD_MS = 500

/** Ticks in one full loop, so the sensor laps once a minute. */
const TICKS_PER_LOOP = 120

const LOOP_CENTER_LATITUDE = 40.7128
const LOOP_CENTER_LONGITUDE = -74.006

/** The loop's radius in degrees, about 110 m, so each tick moves the sixth decimal place. */
const LOOP_RADIUS_DEGREES = 0.001

const ALTITUDE_M = 12.5

const METERS_PER_DEGREE = 111_320
const DEGREES_PER_TURN = 360
const MILLISECONDS_PER_SECOND = 1000
const RADIANS_PER_TURN = 2 * Math.PI

const RADIANS_PER_TICK = RADIANS_PER_TURN / TICKS_PER_LOOP
const TICKS_PER_SECOND = MILLISECONDS_PER_SECOND / TICK_PERIOD_MS
const TURN_RATE_RADIANS_PER_SECOND = RADIANS_PER_TICK * TICKS_PER_SECOND
const TURN_RATE_DEGREES_PER_SECOND =
	(TURN_RATE_RADIANS_PER_SECOND * DEGREES_PER_TURN) / RADIANS_PER_TURN
const SPEED_M_PER_SECOND = LOOP_RADIUS_DEGREES * METERS_PER_DEGREE * TURN_RATE_RADIANS_PER_SECOND
const CENTRIPETAL_ACCELERATION = SPEED_M_PER_SECOND * TURN_RATE_RADIANS_PER_SECOND

/** The fix quality GetAccuracy reports: RTK fixed, per NMEA GGA. */
const NMEA_GGA_FIX_RTK = 4
const POSITION_ACCURACY_M = 0.02
const COMPASS_ERROR_DEGREES = 1.5
const POSITION_HDOP = 0.8
const POSITION_VDOP = 1.1

/** A compass heading in degrees, wrapped into 0 up to 360. */
function wrapHeading(degrees: number): number {
	return ((degrees % DEGREES_PER_TURN) + DEGREES_PER_TURN) % DEGREES_PER_TURN
}

/** Where the sensor is on its loop after `tick` ticks, with the heading it travels along. */
function loopPoint(tick: number) {
	const angle = tick * RADIANS_PER_TICK
	// The loop runs counterclockwise on the map, so the heading turns left as the angle grows.
	const heading = wrapHeading((-angle * DEGREES_PER_TURN) / RADIANS_PER_TURN)
	return {
		latitude: LOOP_CENTER_LATITUDE + LOOP_RADIUS_DEGREES * Math.sin(angle),
		longitude: LOOP_CENTER_LONGITUDE + LOOP_RADIUS_DEGREES * Math.cos(angle),
		heading,
	}
}

/**
 * The demo movement sensor. It drives a fixed loop at a steady speed, one step per tick, so two
 * machines read the same values after the same ticks. The tick timer starts on the first read of a
 * drifting value and stops on `dispose`.
 */
export const demoResource = defineDemoResource<typeof MovementSensorService>({
	type: 'component',
	subtype: 'movement_sensor',
	service: 'viam.component.movementsensor.v1.MovementSensorService',
	create: () => {
		let tick = 0
		let timer: ReturnType<typeof setInterval> | undefined

		function startTimer(): void {
			timer ??= setInterval(() => {
				tick += 1
			}, TICK_PERIOD_MS)
		}

		function readLoopPoint() {
			startTimer()
			return loopPoint(tick)
		}

		function dispose(): void {
			if (timer !== undefined) {
				clearInterval(timer)
				timer = undefined
			}
		}

		return {
			handlers: {
				getPosition: () => {
					const { latitude, longitude } = readLoopPoint()
					return { coordinate: { latitude, longitude }, altitudeM: ALTITUDE_M }
				},
				getCompassHeading: () => ({ value: readLoopPoint().heading }),
				getOrientation: () => ({
					orientation: { oX: 0, oY: 0, oZ: 1, theta: readLoopPoint().heading },
				}),
				getLinearVelocity: () => ({ linearVelocity: { x: 0, y: SPEED_M_PER_SECOND, z: 0 } }),
				getAngularVelocity: () => ({
					angularVelocity: { x: 0, y: 0, z: TURN_RATE_DEGREES_PER_SECOND },
				}),
				// A left turn pulls toward the loop's center, on the sensor's left.
				getLinearAcceleration: () => ({
					linearAcceleration: { x: -CENTRIPETAL_ACCELERATION, y: 0, z: 0 },
				}),
				getAccuracy: () => ({
					accuracy: { position: POSITION_ACCURACY_M, compass: COMPASS_ERROR_DEGREES },
					positionHdop: POSITION_HDOP,
					positionVdop: POSITION_VDOP,
					positionNmeaGgaFix: NMEA_GGA_FIX_RTK,
					compassDegreesError: COMPASS_ERROR_DEGREES,
				}),
				getProperties: () => ({
					linearVelocitySupported: true,
					angularVelocitySupported: true,
					orientationSupported: true,
					positionSupported: true,
					compassHeadingSupported: true,
					linearAccelerationSupported: true,
				}),
				getReadings: () => {
					const { latitude, longitude, heading } = readLoopPoint()
					return {
						readings: {
							latitude: { kind: { case: 'numberValue', value: latitude } },
							longitude: { kind: { case: 'numberValue', value: longitude } },
							altitude_m: { kind: { case: 'numberValue', value: ALTITUDE_M } },
							compass_heading: { kind: { case: 'numberValue', value: heading } },
						},
					}
				},
			},
			dispose,
		}
	},
})
