import { useThrelte } from '@threlte/core'
import { onMount } from 'svelte'
import { Plane, Raycaster, Vector2, Vector3 } from 'three'

import { normalizeDeviceCoordinates } from './normalize-device-coordinates'

const EPSILON = 0.001

// Reports the intersection of a ray cast from the mouse coordinate to an infinite xy plane at z=0.
type ClickHandler = (value: Vector3) => void

export function useRaycastClick(onClick: ClickHandler) {
	const { renderer, camera, dom } = useThrelte()
	const canvas = renderer.domElement
	const raycaster = new Raycaster()
	const pointerDown = new Vector2()
	const pointerUp = new Vector2()
	const plane = new Plane()
	plane.normal.set(0, 0, -1)

	function onpointerdown(event: PointerEvent) {
		normalizeDeviceCoordinates(canvas, event.clientX, event.clientY, pointerDown)
	}

	function onclick(event: MouseEvent) {
		normalizeDeviceCoordinates(canvas, event.clientX, event.clientY, pointerUp)

		const pointerMoved = pointerDown.sub(pointerUp).lengthSq() > EPSILON

		if (pointerMoved) {
			return
		}

		const vec3 = new Vector3()

		raycaster.setFromCamera(pointerUp, camera.current)
		raycaster.ray.intersectPlane(plane, vec3)

		onClick(vec3)
	}

	// On the canvas's wrapper, not the canvas. The map's pan controls capture the pointer on the
	// wrapper, so the browser sends the click there and it never reaches the canvas.
	onMount(() => {
		dom.addEventListener('pointerdown', onpointerdown)
		dom.addEventListener('click', onclick)

		return () => {
			dom.removeEventListener('pointerdown', onpointerdown)
			dom.removeEventListener('click', onclick)
		}
	})
}
