import type { ServoService } from '@viamrobotics/sdk/dist/gen/component/servo/v1/servo_connect'

import { defineDemoResource } from '../demo-resource'

/** The angle a demo servo starts at, in degrees. */
const START_ANGLE_DEG = 90

/** How far the horn turns per second, in degrees. */
const HORN_SPEED_DEG_PER_SECOND = 90

/** How often the motion timer advances the horn, in milliseconds. */
const TICK_PERIOD_MS = 100

const MILLISECONDS_PER_SECOND = 1000

const HORN_STEP_DEG_PER_TICK = Math.round(
	(HORN_SPEED_DEG_PER_SECOND * TICK_PERIOD_MS) / MILLISECONDS_PER_SECOND
)

/**
 * The demo servo. `Move` steps the angle toward its target in whole degrees on one interval timer
 * that exists only while it moves, and resolves when the target is reached or `Stop` ends it.
 */
export const demoResource = defineDemoResource<typeof ServoService>({
	type: 'component',
	subtype: 'servo',
	service: 'viam.component.servo.v1.ServoService',
	create: () => {
		let angleDeg = START_ANGLE_DEG
		let targetAngleDeg = angleDeg
		let timer: ReturnType<typeof setInterval> | undefined
		let settleMove: (() => void) | undefined

		function halt(): void {
			if (timer !== undefined) {
				clearInterval(timer)
				timer = undefined
			}
			const settle = settleMove
			settleMove = undefined
			settle?.()
		}

		function tick(): void {
			const remainingDeg = targetAngleDeg - angleDeg
			if (Math.abs(remainingDeg) <= HORN_STEP_DEG_PER_TICK) {
				angleDeg = targetAngleDeg
				halt()
				return
			}
			angleDeg += Math.sign(remainingDeg) * HORN_STEP_DEG_PER_TICK
		}

		function startMove(nextTargetDeg: number): Promise<void> {
			halt()
			targetAngleDeg = Math.round(nextTargetDeg)
			return new Promise((resolve) => {
				settleMove = resolve
				timer = setInterval(tick, TICK_PERIOD_MS)
			})
		}

		return {
			handlers: {
				move: async (request) => {
					await startMove(request.angleDeg)
					return {}
				},
				getPosition: () => ({ positionDeg: angleDeg }),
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
