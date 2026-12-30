import { Code, ConnectError } from '@connectrpc/connect'
import type { BaseService } from '@viamrobotics/sdk/dist/gen/component/base/v1/base_connect'

import { defineDemoResource } from '../demo-resource'

const MILLISECONDS_PER_SECOND = 1000

/** The geometry `GetProperties` reports. */
const DEMO_WIDTH_METERS = 0.4
const DEMO_TURNING_RADIUS_METERS = 0.2
const DEMO_WHEEL_CIRCUMFERENCE_METERS = 0.35

interface Vector3Like {
	x: number
	y: number
	z: number
}

function isNonZeroVector(vector: Vector3Like | undefined): boolean {
	return vector !== undefined && (vector.x !== 0 || vector.y !== 0 || vector.z !== 0)
}

/** `setTimeout` fires at once for a delay past 2^31 - 1 ms, so a longer move is capped here and runs until `Stop`. */
const MAX_MOVE_DURATION_MS = 2 ** 31 - 1

/** How long a bounded move runs, from its extent and its speed. */
function resolveDurationMs(extent: number, speed: number): number {
	const durationMs = (Math.abs(extent) / Math.abs(speed)) * MILLISECONDS_PER_SECOND
	return Math.min(durationMs, MAX_MOVE_DURATION_MS)
}

function requireNonZeroSpeed(speed: number): void {
	if (speed === 0) {
		throw new ConnectError('speed must not be zero', Code.InvalidArgument)
	}
}

/**
 * The demo base. `isMoving` follows one flag, and a timeout exists only while a bounded move runs.
 * `SetPower` and `SetVelocity` answer at once and run until `Stop`. `Spin` and `MoveStraight` stop on
 * their own, and hold their call until the move ends or something else ends it.
 */
export const demoResource = defineDemoResource<typeof BaseService>({
	type: 'component',
	subtype: 'base',
	service: 'viam.component.base.v1.BaseService',
	create: () => {
		let isMoving = false
		let stopTimer: ReturnType<typeof setTimeout> | undefined
		let settleMove: (() => void) | undefined

		function clearStopTimer(): void {
			if (stopTimer !== undefined) {
				clearTimeout(stopTimer)
				stopTimer = undefined
			}
		}

		function settlePendingMove(): void {
			const settle = settleMove
			settleMove = undefined
			settle?.()
		}

		function halt(): void {
			clearStopTimer()
			isMoving = false
			settlePendingMove()
		}

		function runUntilStopped(): void {
			halt()
			isMoving = true
		}

		function runFor(extent: number, speed: number): Promise<void> {
			halt()
			if (extent === 0) {
				return Promise.resolve()
			}
			isMoving = true
			return new Promise((resolve) => {
				settleMove = resolve
				stopTimer = setTimeout(halt, resolveDurationMs(extent, speed))
			})
		}

		function runWhileNonZero(linear: Vector3Like | undefined, angular: Vector3Like | undefined) {
			if (isNonZeroVector(linear) || isNonZeroVector(angular)) {
				runUntilStopped()
				return
			}
			halt()
		}

		return {
			handlers: {
				setPower: (request) => {
					runWhileNonZero(request.linear, request.angular)
					return {}
				},
				setVelocity: (request) => {
					runWhileNonZero(request.linear, request.angular)
					return {}
				},
				spin: async (request) => {
					requireNonZeroSpeed(request.degsPerSec)
					await runFor(request.angleDeg, request.degsPerSec)
					return {}
				},
				moveStraight: async (request) => {
					requireNonZeroSpeed(request.mmPerSec)
					await runFor(Number(request.distanceMm), request.mmPerSec)
					return {}
				},
				stop: () => {
					halt()
					return {}
				},
				isMoving: () => ({ isMoving }),
				getProperties: () => ({
					widthMeters: DEMO_WIDTH_METERS,
					turningRadiusMeters: DEMO_TURNING_RADIUS_METERS,
					wheelCircumferenceMeters: DEMO_WHEEL_CIRCUMFERENCE_METERS,
				}),
			},
			dispose: halt,
		}
	},
})
