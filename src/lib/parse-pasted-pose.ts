import type { Pose } from '@viamrobotics/sdk'

const poseKeys: readonly (keyof Pose)[] = ['x', 'y', 'z', 'oX', 'oY', 'oZ', 'theta']

/**
 * Parses a clipboard string as a pose. Accepts a JSON object with numeric
 * `x`, `y`, `z`, `oX`, `oY`, `oZ`, and `theta` fields. That is the shape the pose
 * editor copies, so poses can be pasted between any widget that edits one.
 *
 * @param data - The pasted string.
 * @returns The parsed pose, or `undefined` if it is not a valid pose.
 */
export function parsePastedPose(data: string): Pose | undefined {
	let parsed: unknown
	try {
		parsed = JSON.parse(data)
	} catch {
		return undefined
	}

	if (!isPose(parsed)) {
		return undefined
	}

	const { x, y, z, oX, oY, oZ, theta } = parsed
	return { x, y, z, oX, oY, oZ, theta }
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null
}

function isPose(value: unknown): value is Pose {
	return isRecord(value) && poseKeys.every((key) => Number.isFinite(value[key]))
}
