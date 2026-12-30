import { Code, ConnectError } from '@connectrpc/connect'
import type { MotorService } from '@viamrobotics/sdk/dist/gen/component/motor/v1/motor_connect'

import { defineDemoResource } from '../demo-resource'

/** The largest power fraction `SetPower` accepts, in either direction. */
const MAX_POWER_FRACTION = 1

/** The speed a full power fraction maps to, so power and rpm describe the same motion. */
const NOMINAL_MAX_RPM = 120

/** How often the motion timer advances the position, in milliseconds. */
const TICK_PERIOD_MS = 100

const MILLISECONDS_PER_SECOND = 1000
const SECONDS_PER_MINUTE = 60

const REVOLUTIONS_PER_TICK_AT_ONE_RPM =
	TICK_PERIOD_MS / MILLISECONDS_PER_SECOND / SECONDS_PER_MINUTE

function clampPowerFraction(power: number): number {
	return Math.min(MAX_POWER_FRACTION, Math.max(-MAX_POWER_FRACTION, power))
}

/** The direction a `GoFor` runs: the rpm sign and the revolutions sign multiply. */
function resolveGoForDirection(rpm: number, revolutions: number): number {
	return Math.sign(rpm) * (revolutions === 0 ? 1 : Math.sign(revolutions))
}

function requireNonZeroRpm(rpm: number): void {
	if (rpm === 0) {
		throw new ConnectError('rpm must not be zero', Code.InvalidArgument)
	}
}

/**
 * The demo motor. Motion runs on one interval timer that exists only while the motor moves.
 * `SetPower`, `SetRPM`, and a `GoFor` of zero revolutions answer at once and run until `Stop`. Any
 * other `GoFor`, and `GoTo`, run to a target, and hold their call until they reach it or something
 * else ends the move.
 */
export const demoResource = defineDemoResource<typeof MotorService>({
	type: 'component',
	subtype: 'motor',
	service: 'viam.component.motor.v1.MotorService',
	create: () => {
		// Revolutions since the motor was created, before the zero offset applies.
		let rawPosition = 0
		let zeroOffset = 0
		let signedRpm = 0
		// The raw position a bounded move stops at, or undefined when the move runs until `Stop`.
		let targetRawPosition: number | undefined
		let timer: ReturnType<typeof setInterval> | undefined
		let settleMove: (() => void) | undefined

		function clearTimer(): void {
			if (timer !== undefined) {
				clearInterval(timer)
				timer = undefined
			}
		}

		function settlePendingMove(): void {
			const settle = settleMove
			settleMove = undefined
			settle?.()
		}

		function halt(): void {
			clearTimer()
			signedRpm = 0
			targetRawPosition = undefined
			settlePendingMove()
		}

		function hasReachedTarget(): boolean {
			if (targetRawPosition === undefined) {
				return false
			}
			return signedRpm > 0 ? rawPosition >= targetRawPosition : rawPosition <= targetRawPosition
		}

		function tick(): void {
			rawPosition += signedRpm * REVOLUTIONS_PER_TICK_AT_ONE_RPM
			if (hasReachedTarget() && targetRawPosition !== undefined) {
				rawPosition = targetRawPosition
				halt()
			}
		}

		function runUntilStopped(rpm: number): void {
			halt()
			if (rpm === 0) {
				return
			}
			signedRpm = rpm
			timer = setInterval(tick, TICK_PERIOD_MS)
		}

		function runToTarget(rpm: number, target: number): Promise<void> {
			runUntilStopped(rpm)
			targetRawPosition = target
			return new Promise((resolve) => {
				settleMove = resolve
			})
		}

		return {
			handlers: {
				setPower: (request) => {
					runUntilStopped(clampPowerFraction(request.powerPct) * NOMINAL_MAX_RPM)
					return {}
				},
				setRPM: (request) => {
					runUntilStopped(request.rpm)
					return {}
				},
				goFor: async (request) => {
					requireNonZeroRpm(request.rpm)
					const direction = resolveGoForDirection(request.rpm, request.revolutions)
					const speed = Math.abs(request.rpm) * direction
					if (request.revolutions === 0) {
						runUntilStopped(speed)
						return {}
					}
					await runToTarget(speed, rawPosition + Math.abs(request.revolutions) * direction)
					return {}
				},
				goTo: async (request) => {
					requireNonZeroRpm(request.rpm)
					const target = request.positionRevolutions + zeroOffset
					const direction = target >= rawPosition ? 1 : -1
					await runToTarget(Math.abs(request.rpm) * direction, target)
					return {}
				},
				stop: () => {
					halt()
					return {}
				},
				resetZeroPosition: (request) => {
					// The offset is where the new zero sits from here, so this position then reads `-offset`.
					zeroOffset = rawPosition + request.offset
					return {}
				},
				getPosition: () => ({ position: rawPosition - zeroOffset }),
				getProperties: () => ({ positionReporting: true }),
				isPowered: () => {
					const powerPct = clampPowerFraction(signedRpm / NOMINAL_MAX_RPM)
					return { isOn: signedRpm !== 0, powerPct }
				},
				isMoving: () => ({ isMoving: timer !== undefined }),
			},
			dispose: halt,
		}
	},
})
