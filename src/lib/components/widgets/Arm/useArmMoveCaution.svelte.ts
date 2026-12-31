import type { Pose } from '@viamrobotics/sdk'
import type { ArmMoveEstimator } from '@viamrobotics/visualization/lib'

import { untrack } from 'svelte'

import { armMoveCaution } from './arm-move-caution'

// Past encoder noise, so an arm at rest is not estimated again on every poll.
const KEY_DECIMALS = 1
const ORIENTATION_KEY_DECIMALS = 3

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
 * can take tens of milliseconds, so one runs only when a value it uses changes.
 */
export function useArmMoveCaution(readOptions: () => ArmMoveCautionOptions) {
	const estimator = $derived(readOptions().estimator)

	const moveKey = $derived.by(() => {
		const { jointPositions, currentPose, targetPose } = readOptions()
		if (jointPositions === undefined || targetPose === undefined) return undefined

		const joints = jointPositions.map((position) => position.toFixed(KEY_DECIMALS))
		return [...joints, poseKey(currentPose), poseKey(targetPose)].join(' ')
	})

	const caution = $derived.by(() => {
		if (estimator === undefined || moveKey === undefined) return undefined

		const { jointPositions, currentPose, targetPose } = untrack(readOptions)
		if (jointPositions === undefined || targetPose === undefined) return undefined

		const estimate = estimator.estimate({ jointPositions, currentPose, targetPose })
		return estimate && armMoveCaution(estimate)
	})

	return {
		get current() {
			return caution
		},
	}
}

function poseKey({ x, y, z, oX, oY, oZ, theta }: Pose) {
	const orientation = [oX, oY, oZ].map((value) => value.toFixed(ORIENTATION_KEY_DECIMALS))
	return [...[x, y, z, theta].map((value) => value.toFixed(KEY_DECIMALS)), ...orientation].join(' ')
}
