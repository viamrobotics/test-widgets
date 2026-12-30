import { Code, ConnectError } from '@connectrpc/connect'
import type { GripperService } from '@viamrobotics/sdk/dist/gen/component/gripper/v1/gripper_connect'

import { defineDemoResource } from '../demo-resource'

/** The jaw width of a fully open gripper, in millimeters. */
const OPEN_WIDTH_MM = 80

/** The jaw width a grab closes to, in millimeters. */
const GRAB_WIDTH_MM = 20

/** How far the jaws travel per second, in millimeters. */
const JAW_SPEED_MM_PER_SECOND = 40

/** How often the motion timer advances the jaws, in milliseconds. */
const TICK_PERIOD_MS = 100

const MILLISECONDS_PER_SECOND = 1000

const JAW_STEP_MM_PER_TICK = (JAW_SPEED_MM_PER_SECOND * TICK_PERIOD_MS) / MILLISECONDS_PER_SECOND

function clampToJawRange(widthMm: number): number {
	return Math.min(OPEN_WIDTH_MM, Math.max(0, widthMm))
}

/** The jaw width for an opening from 0 (where a grab closes to) to 1 (fully open). */
function percentOpenToWidth(percentOpen: number): number {
	return GRAB_WIDTH_MM + percentOpen * (OPEN_WIDTH_MM - GRAB_WIDTH_MM)
}

/** The opening for a jaw width. Jaws closed past the grab width still read 0. */
function widthToPercentOpen(widthMm: number): number {
	return Math.max(0, (widthMm - GRAB_WIDTH_MM) / (OPEN_WIDTH_MM - GRAB_WIDTH_MM))
}

/**
 * The demo gripper. Its one input is the jaw width in millimeters. `Open`, `Grab`, `GoToInputs`,
 * and `SetPercentOpen` move it on one interval timer that exists only while it moves, and each
 * call resolves when the move completes or `Stop` ends it.
 */
export const demoResource = defineDemoResource<typeof GripperService>({
	type: 'component',
	subtype: 'gripper',
	service: 'viam.component.gripper.v1.GripperService',
	create: () => {
		let jawWidthMm = OPEN_WIDTH_MM
		let isHoldingSomething = false
		let targetWidthMm = jawWidthMm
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
			const remainingMm = targetWidthMm - jawWidthMm
			if (Math.abs(remainingMm) <= JAW_STEP_MM_PER_TICK) {
				jawWidthMm = targetWidthMm
				halt()
				return
			}
			jawWidthMm += Math.sign(remainingMm) * JAW_STEP_MM_PER_TICK
		}

		function startMove(widthMm: number): Promise<void> {
			halt()
			isHoldingSomething = false
			targetWidthMm = widthMm
			return new Promise((resolve) => {
				settleMove = resolve
				timer = setInterval(tick, TICK_PERIOD_MS)
			})
		}

		return {
			handlers: {
				open: async () => {
					await startMove(OPEN_WIDTH_MM)
					return {}
				},
				grab: async () => {
					await startMove(GRAB_WIDTH_MM)
					isHoldingSomething = jawWidthMm === GRAB_WIDTH_MM
					return { success: isHoldingSomething }
				},
				goToInputs: async (request) => {
					const [widthMm = jawWidthMm] = request.values
					if (!Number.isFinite(widthMm)) {
						throw new ConnectError('the jaw width must be a finite number', Code.InvalidArgument)
					}
					await startMove(clampToJawRange(widthMm))
					return {}
				},
				setPercentOpen: async ({ percentOpen }) => {
					// Written so NaN fails it too.
					if (!(percentOpen >= 0 && percentOpen <= 1)) {
						throw new ConnectError('percent open must be from 0 to 1', Code.InvalidArgument)
					}
					await startMove(percentOpenToWidth(percentOpen))
					return {}
				},
				getPercentOpen: () => ({ percentOpen: widthToPercentOpen(jawWidthMm) }),
				getProperties: () => ({ percentOpenSupported: true }),
				stop: () => {
					halt()
					return {}
				},
				isMoving: () => ({ isMoving: timer !== undefined }),
				isHoldingSomething: () => ({ isHoldingSomething }),
				getCurrentInputs: () => ({ values: [jawWidthMm] }),
			},
			dispose: halt,
		}
	},
})
