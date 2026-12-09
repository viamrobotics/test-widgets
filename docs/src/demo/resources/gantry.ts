import { Code, ConnectError } from '@connectrpc/connect'
import type { GantryService } from '@viamrobotics/sdk/dist/gen/component/gantry/v1/gantry_connect'

import { defineDemoResource } from '../demo-resource'

/** The travel of each axis in millimeters, so the demo gantry has three axes of different length. */
const AXIS_LENGTHS_MM: readonly number[] = [400, 300, 200]

/** How often the motion timer advances the axes, in milliseconds. */
const TICK_PERIOD_MS = 100

const MILLISECONDS_PER_SECOND = 1000

/** The speed `Home` travels at on every axis, in millimeters per second. */
const HOMING_SPEED_MM_PER_SECOND = 100

function clampToAxis(positionMm: number, axis: number): number {
	const lengthMm = AXIS_LENGTHS_MM[axis] ?? 0
	return Math.min(lengthMm, Math.max(0, positionMm))
}

function requireOneValuePerAxis(values: readonly number[], fieldName: string): void {
	if (values.length !== AXIS_LENGTHS_MM.length) {
		throw new ConnectError(
			`${fieldName} needs ${AXIS_LENGTHS_MM.length} values, got ${values.length}`,
			Code.InvalidArgument
		)
	}
}

function requirePositiveSpeeds(speeds: readonly number[]): void {
	if (speeds.some((speed) => !(speed > 0))) {
		throw new ConnectError('every speed must be above 0 mm/s', Code.InvalidArgument)
	}
}

/**
 * The demo gantry, with three axes of fixed length. A move travels at the requested speed on each
 * axis. It runs on one interval timer that exists only while the gantry moves, and the move's call
 * resolves when the gantry arrives or `Stop` ends it, as the real RPCs do.
 */
export const demoResource = defineDemoResource<typeof GantryService>({
	type: 'component',
	subtype: 'gantry',
	service: 'viam.component.gantry.v1.GantryService',
	create: () => {
		const positionsMm: number[] = AXIS_LENGTHS_MM.map(() => 0)
		let targetsMm: number[] = AXIS_LENGTHS_MM.map(() => 0)
		let speedsMmPerSec: number[] = AXIS_LENGTHS_MM.map(() => 0)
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
			settlePendingMove()
		}

		function stepAxis(axis: number): void {
			const positionMm = positionsMm[axis] ?? 0
			const targetMm = targetsMm[axis] ?? positionMm
			const stepMm = ((speedsMmPerSec[axis] ?? 0) * TICK_PERIOD_MS) / MILLISECONDS_PER_SECOND
			const remainingMm = targetMm - positionMm
			positionsMm[axis] =
				Math.abs(remainingMm) <= stepMm ? targetMm : positionMm + Math.sign(remainingMm) * stepMm
		}

		function hasArrived(): boolean {
			return positionsMm.every((positionMm, axis) => positionMm === targetsMm[axis])
		}

		function tick(): void {
			positionsMm.forEach((_, axis) => {
				stepAxis(axis)
			})
			if (hasArrived()) {
				halt()
			}
		}

		function startMotion(): void {
			timer = setInterval(tick, TICK_PERIOD_MS)
		}

		function travel(newTargetsMm: number[], newSpeedsMmPerSec: number[]): Promise<void> {
			halt()
			targetsMm = newTargetsMm.map(clampToAxis)
			speedsMmPerSec = newSpeedsMmPerSec
			if (hasArrived()) {
				return Promise.resolve()
			}
			return new Promise((resolve) => {
				settleMove = resolve
				startMotion()
			})
		}

		return {
			handlers: {
				getPosition: () => ({ positionsMm: [...positionsMm] }),
				getLengths: () => ({ lengthsMm: [...AXIS_LENGTHS_MM] }),
				moveToPosition: async (request) => {
					requireOneValuePerAxis(request.positionsMm, 'positionsMm')
					requireOneValuePerAxis(request.speedsMmPerSec, 'speedsMmPerSec')
					requirePositiveSpeeds(request.speedsMmPerSec)
					await travel(request.positionsMm, request.speedsMmPerSec)
					return {}
				},
				home: async () => {
					await travel(
						AXIS_LENGTHS_MM.map(() => 0),
						AXIS_LENGTHS_MM.map(() => HOMING_SPEED_MM_PER_SECOND)
					)
					return { homed: true }
				},
				isMoving: () => ({ isMoving: timer !== undefined }),
				stop: () => {
					halt()
					return {}
				},
			},
			dispose: halt,
		}
	},
})
