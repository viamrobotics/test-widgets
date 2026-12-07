import type { Object3D } from 'three'

import { Mesh } from 'three'

/** The first mesh under `root`, if any. */
export function sphereMeshIn(root: Object3D) {
	const found = root.getObjectByProperty('isMesh', true)
	return found instanceof Mesh ? found : undefined
}
