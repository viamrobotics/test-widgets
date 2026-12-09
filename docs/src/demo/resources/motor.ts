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
 * `SetPower` and `SetRPM` run until `Stop`, `GoFor` and `GoTo` run to a target and stop there.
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

		function clearTimer(): void {
			if (timer !== undefined) {
				clearInterval(timer)
				timer = undefined
			}
		}

		function halt(): void {
			clearTimer()
			signedRpm = 0
			targetRawPosition = undefined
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

		function run(rpm: number, target: number | undefined): void {
			halt()
			if (rpm === 0) {
				return
			}
			signedRpm = rpm
			targetRawPosition = target
			timer = setInterval(tick, TICK_PERIOD_MS)
		}

		return {
			handlers: {
				setPower: (request) => {
					run(clampPowerFraction(request.powerPct) * NOMINAL_MAX_RPM, undefined)
					return {}
				},
				setRPM: (request) => {
					run(request.rpm, undefined)
					return {}
				},
				goFor: (request) => {
					requireNonZeroRpm(request.rpm)
					const direction = resolveGoForDirection(request.rpm, request.revolutions)
					const speed = Math.abs(request.rpm) * direction
					const target =
						request.revolutions === 0
							? undefined
							: rawPosition + Math.abs(request.revolutions) * direction
					run(speed, target)
					return {}
				},
				goTo: (request) => {
					requireNonZeroRpm(request.rpm)
					const target = request.positionRevolutions + zeroOffset
					const direction = target >= rawPosition ? 1 : -1
					run(Math.abs(request.rpm) * direction, target)
					return {}
				},
				stop: () => {
					halt()
					return {}
				},
				resetZeroPosition: (request) => {
					zeroOffset = rawPosition - request.offset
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
