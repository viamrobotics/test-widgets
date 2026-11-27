import type { Object3D } from 'three'

import { cleanup, render } from '@threlte/test'
import {
	BackSide,
	CanvasTexture,
	Mesh,
	MeshBasicMaterial,
	PerspectiveCamera,
	SphereGeometry,
} from 'three'
import { beforeEach, describe, expect, it } from 'vitest'

import type { PanoCoverage } from '../get-pano-coverage-from-xmp'

import Subject from '../PanoSphereScene.svelte'

const FULL_SPHERE_FOV = 75

const cropped: PanoCoverage = {
	kind: 'gpano',
	phiStart: 0,
	phiLength: Math.PI * 2,
	thetaStart: 1,
	thetaLength: 0.5,
}

const textureOfSize = (width: number, height: number) => {
	const canvas = document.createElement('canvas')
	canvas.width = width
	canvas.height = height
	const texture = new CanvasTexture(canvas)
	texture.needsUpdate = true
	return texture
}

const sphereMeshIn = (root: Object3D) => {
	const found = root.getObjectByProperty('isMesh', true)
	return found instanceof Mesh ? found : undefined
}

const sphereGeometryOf = (mesh: Mesh | undefined) =>
	mesh?.geometry instanceof SphereGeometry ? mesh.geometry : undefined

describe('<PanoSphereScene>', () => {
	beforeEach(() => cleanup())

	it('draws no sphere before it has a texture', () => {
		const { scene } = render(Subject, { coverage: null })

		expect(sphereMeshIn(scene)).toBeUndefined()
	})

	it('paints the texture on the inside of a sphere, mirrored so the image reads correctly', () => {
		const map = textureOfSize(16, 8)

		const { scene } = render(Subject, { coverage: null, map })

		const mesh = sphereMeshIn(scene)
		expect(mesh?.material).toBeInstanceOf(MeshBasicMaterial)
		if (!(mesh?.material instanceof MeshBasicMaterial))
			throw new Error('The sphere has no basic material')
		expect(mesh.material.map).toBe(map)
		expect(mesh.material.side).toBe(BackSide)
		expect(mesh.scale.toArray()).toEqual([-1, 1, 1])
	})

	it('covers the whole sphere when the image has no coverage', () => {
		const { scene } = render(Subject, { coverage: null, map: textureOfSize(16, 8) })

		expect(sphereGeometryOf(sphereMeshIn(scene))?.parameters).toMatchObject({
			phiStart: 0,
			phiLength: Math.PI * 2,
			thetaStart: 0,
			thetaLength: Math.PI,
		})
	})

	it('covers only the band the image coverage describes', () => {
		const { scene } = render(Subject, { coverage: cropped, map: textureOfSize(16, 8) })

		expect(sphereGeometryOf(sphereMeshIn(scene))?.parameters).toMatchObject({
			phiStart: cropped.phiStart,
			phiLength: cropped.phiLength,
			thetaStart: cropped.thetaStart,
			thetaLength: cropped.thetaLength,
		})
	})

	it('keeps the default field of view for a full sphere', () => {
		const { camera } = render(Subject, { coverage: null, map: textureOfSize(16, 8) })

		expect(camera.current).toBeInstanceOf(PerspectiveCamera)
		if (!(camera.current instanceof PerspectiveCamera))
			throw new Error('The scene has no perspective camera')
		expect(camera.current.fov).toBe(FULL_SPHERE_FOV)
	})

	it('fits the field of view to the band of a partial sphere', () => {
		const { camera } = render(Subject, { coverage: cropped, map: textureOfSize(16, 8) })

		if (!(camera.current instanceof PerspectiveCamera))
			throw new Error('The scene has no perspective camera')
		expect(camera.current.fov).toBeCloseTo((cropped.thetaLength * 180) / Math.PI, 5)
	})

	it('releases the sphere geometry and its texture when it unmounts', async () => {
		const { context, scene, advance, rerender, unmount } = render(Subject, { coverage: null })
		const { memory } = context.renderer.info
		const baselineGeometries = memory.geometries
		const baselineTextures = memory.textures

		await rerender({ map: textureOfSize(16, 8) })
		advance()
		expect(sphereMeshIn(scene), 'the sphere appears with its texture').toBeDefined()
		expect(memory.geometries, 'the drawn sphere holds one geometry').toBe(baselineGeometries + 1)
		expect(memory.textures, 'the drawn sphere holds one texture').toBe(baselineTextures + 1)

		unmount()

		expect(memory.geometries).toBe(baselineGeometries)
		expect(memory.textures).toBe(baselineTextures)
	})
})
