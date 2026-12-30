import { useThrelte } from '@threlte/core'
import { onMount } from 'svelte'
import { Plane, Raycaster, Vector2, Vector3 } from 'three'

import { normalizeDeviceCoordinates } from './normalize-device-coordinates'

// How far the pointer may stray during a press, in CSS pixels, before the press pans the map instead
// of clicking it.
const CLICK_TOLERANCE_PX = 4

// Reports the intersection of a ray cast from the mouse coordinate to an infinite xy plane at z=0.
type ClickHandler = (value: Vector3) => void

export function useRaycastClick(onClick: ClickHandler) {
	const { renderer, camera, dom } = useThrelte()
	const canvas = renderer.domElement
	const raycaster = new Raycaster()
	const pressPoint = new Vector2()
	const currentPoint = new Vector2()
	const clickCoordinates = new Vector2()
	const plane = new Plane()
	plane.normal.set(0, 0, -1)

	// The farthest the pointer has been from the press, since a pan can end back where it began.
	let farthestTravelPx = 0

	function recordTravel(event: MouseEvent) {
		currentPoint.set(event.clientX, event.clientY)
		farthestTravelPx = Math.max(farthestTravelPx, pressPoint.distanceTo(currentPoint))
	}

	function onpointerdown(event: PointerEvent) {
		pressPoint.set(event.clientX, event.clientY)
		farthestTravelPx = 0
	}

	function onclick(event: MouseEvent) {
		recordTravel(event)

		if (farthestTravelPx > CLICK_TOLERANCE_PX) {
			return
		}

		const vec3 = new Vector3()

		normalizeDeviceCoordinates(canvas, event.clientX, event.clientY, clickCoordinates)
		raycaster.setFromCamera(clickCoordinates, camera.current)
		raycaster.ray.intersectPlane(plane, vec3)

		onClick(vec3)
	}

	// On the canvas's wrapper, not the canvas. The map's pan controls capture the pointer on the
	// wrapper, so the browser sends the click there and it never reaches the canvas.
	onMount(() => {
		dom.addEventListener('pointerdown', onpointerdown)
		dom.addEventListener('pointermove', recordTravel)
		dom.addEventListener('click', onclick)

		return () => {
			dom.removeEventListener('pointerdown', onpointerdown)
			dom.removeEventListener('pointermove', recordTravel)
			dom.removeEventListener('click', onclick)
		}
	})
}
