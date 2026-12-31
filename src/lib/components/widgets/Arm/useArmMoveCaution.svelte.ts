import type { Pose } from '@viamrobotics/sdk'
import type { ArmMoveEstimator } from '@viamrobotics/visualization/lib'

import { Debounced } from 'runed'

import { armMoveCaution } from './arm-move-caution'

/** How long the inputs hold still before an estimate runs, so typing never waits on one. */
export const CAUTION_SETTLE_MS = 250

// Past encoder noise, so an arm at rest is not estimated again on every poll. In mm or degrees.
const POSITION_TOLERANCE = 0.1
const ORIENTATION_TOLERANCE = 0.001

interface ArmMove {
	jointPositions: number[]
	currentPose: Pose
	targetPose: Pose
}

interface ArmMoveCautionOptions {
	/** `undefined` until the arm's model is read, and for an arm that reports none. */
	estimator: ArmMoveEstimator | undefined
	jointPositions: number[] | undefined
	currentPose: Pose
	/** `undefined` when there is no move to warn about. */
	targetPose: Pose | undefined
}

/**
 * The caution to show before a move, from an estimate of how far each joint would turn. An estimate
 * blocks the page for tens of milliseconds, and up to about a second on some arms, so one runs only
 * once the move it describes has changed and settled.
 */
export function useArmMoveCaution(readOptions: () => ArmMoveCautionOptions) {
	const estimator = $derived(readOptions().estimator)

	let lastMove: ArmMove | undefined
	const move = $derived.by(() => {
		const { jointPositions, currentPose, targetPose } = readOptions()
		if (jointPositions === undefined || targetPose === undefined) {
			lastMove = undefined
			return undefined
		}

		const nextMove = { jointPositions, currentPose, targetPose }
		if (lastMove === undefined || !isSameMove(lastMove, nextMove)) lastMove = nextMove
		return lastMove
	})

	const settledMove = new Debounced(() => move, CAUTION_SETTLE_MS)

	const caution = $derived.by(() => {
		if (estimator === undefined || settledMove.current === undefined) return undefined

		const estimate = estimator.estimate(settledMove.current)
		return estimate && armMoveCaution(estimate)
	})

	return {
		get current() {
			return move === undefined ? undefined : caution
		},
	}
}

function isSameMove(a: ArmMove, b: ArmMove) {
	return (
		a.jointPositions.length === b.jointPositions.length &&
		a.jointPositions.every((position, index) =>
			isNear(position, b.jointPositions[index], POSITION_TOLERANCE)
		) &&
		isSamePose(a.currentPose, b.currentPose) &&
		isSamePose(a.targetPose, b.targetPose)
	)
}

function isSamePose(a: Pose, b: Pose) {
	return (
		(['x', 'y', 'z', 'theta'] as const).every((key) =>
			isNear(a[key], b[key], POSITION_TOLERANCE)
		) && (['oX', 'oY', 'oZ'] as const).every((key) => isNear(a[key], b[key], ORIENTATION_TOLERANCE))
	)
}

function isNear(a: number, b: number | undefined, tolerance: number) {
	return b !== undefined && Math.abs(a - b) <= tolerance
}
