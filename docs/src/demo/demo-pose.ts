import { Vector3 } from 'three'

import {
	type OrientationVectorDegrees,
	orientationVectorToQuaternion,
	quaternionToOrientationVector,
} from '../../../src/lib/components/widgets/Arm/orientation-vector'

/** A position in millimeters and an orientation vector in degrees, as a Viam `Pose` holds them. */
export interface DemoPose extends OrientationVectorDegrees {
	x: number
	y: number
	z: number
}

/** The pose of a frame that sits exactly on its parent. */
export const IDENTITY_POSE: Readonly<DemoPose> = { x: 0, y: 0, z: 0, oX: 0, oY: 0, oZ: 1, theta: 0 }

/** Reads `local`, a pose given in the frame at `parent`, in the frame `parent` itself is given in. */
export function composePoses(parent: DemoPose, local: DemoPose): DemoPose {
	const rotation = orientationVectorToQuaternion(parent)
	const { x, y, z } = new Vector3(local.x, local.y, local.z)
		.applyQuaternion(rotation)
		.add(new Vector3(parent.x, parent.y, parent.z))
	const orientation = rotation.multiply(orientationVectorToQuaternion(local))
	return { x, y, z, ...quaternionToOrientationVector(orientation) }
}

/** The pose of the parent frame, as the frame at `pose` sees it. */
export function invertPose(pose: DemoPose): DemoPose {
	const rotation = orientationVectorToQuaternion(pose).invert()
	const { x, y, z } = new Vector3(-pose.x, -pose.y, -pose.z).applyQuaternion(rotation)
	return { x, y, z, ...quaternionToOrientationVector(rotation) }
}
