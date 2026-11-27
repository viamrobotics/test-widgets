import type { SvelteMap } from 'svelte/reactivity'
import type { Object3D } from 'three'

import { cleanup, render } from '@threlte/test'
import { flushSync } from 'svelte'
import { Mesh, MeshBasicMaterial, SphereGeometry, VideoTexture } from 'three'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../LiveThreeSixtyCameraView.svelte'

const streams = vi.hoisted((): { map: SvelteMap<'stream', MediaStream> | undefined } => ({
	map: undefined,
}))

vi.mock('@viamrobotics/svelte-sdk', async () => {
	const { SvelteMap: ReactiveMap } = await import('svelte/reactivity')
	streams.map = new ReactiveMap()
	return {
		createStreamClient: () => ({
			current: undefined,
			error: undefined,
			get mediaStream() {
				return streams.map?.get('stream') ?? null
			},
			resolutions: undefined,
			setResolution() {},
		}),
	}
})

const live = () => {
	if (!streams.map) throw new Error('The svelte-sdk mock was never loaded')
	return streams.map
}

const partID = 'test-part'
const resourceName = 'test-camera'

const sphereMeshIn = (root: Object3D) => {
	const found = root.getObjectByProperty('isMesh', true)
	return found instanceof Mesh ? found : undefined
}

const videoTextureOf = (mesh: Mesh | undefined) =>
	mesh?.material instanceof MeshBasicMaterial && mesh.material.map instanceof VideoTexture
		? mesh.material.map
		: undefined

const watchDisposal = (texture: VideoTexture | undefined) => {
	const disposal = { happened: false }
	texture?.addEventListener('dispose', () => {
		disposal.happened = true
	})
	return disposal
}

describe('<LiveThreeSixtyCameraView>', () => {
	beforeEach(() => {
		cleanup()
		live().clear()
		vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue()
	})

	it('draws no sphere before the camera has a stream', () => {
		const { scene } = render(Subject, { partID, resourceName })

		expect(sphereMeshIn(scene)).toBeUndefined()
	})

	it('paints the live stream on the inside of a sphere', () => {
		const mediaStream = new MediaStream()
		live().set('stream', mediaStream)

		const { scene } = render(Subject, { partID, resourceName })

		const mesh = sphereMeshIn(scene)
		expect(mesh?.geometry).toBeInstanceOf(SphereGeometry)
		const texture = videoTextureOf(mesh)
		expect(texture?.image.srcObject, 'the texture plays the camera stream').toBe(mediaStream)
	})

	describe('when play() rejects', () => {
		const settle = () =>
			new Promise<void>((resolve) => {
				setTimeout(resolve, 0)
			})

		// Stubs play() with a rejected promise and spies on its `catch`.
		const rejectPlayWith = (error: DOMException) => {
			const rejection = Promise.reject(error)
			const caught = vi.spyOn(rejection, 'catch')
			vi.spyOn(HTMLMediaElement.prototype, 'play').mockReturnValue(rejection)
			return caught
		}

		it('ignores an AbortError from a play() that pause() cut short', async () => {
			const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
			const caught = rejectPlayWith(
				new DOMException('The play() request was interrupted', 'AbortError')
			)
			live().set('stream', new MediaStream())

			render(Subject, { partID, resourceName })
			await settle()

			expect(caught, 'the rejection is handled').toHaveBeenCalled()
			expect(error).not.toHaveBeenCalled()
		})

		it('reports any other rejection', async () => {
			const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
			const caught = rejectPlayWith(new DOMException('play() is not allowed', 'NotAllowedError'))
			live().set('stream', new MediaStream())

			render(Subject, { partID, resourceName })
			await settle()

			expect(caught, 'the rejection is handled').toHaveBeenCalled()
			expect(error).toHaveBeenCalledOnce()
		})
	})

	it('removes the sphere and releases its texture when the stream goes away', () => {
		live().set('stream', new MediaStream())
		const { scene } = render(Subject, { partID, resourceName })
		const disposal = watchDisposal(videoTextureOf(sphereMeshIn(scene)))
		expect(sphereMeshIn(scene), 'the sphere appears first').toBeDefined()

		live().delete('stream')
		flushSync()

		expect(sphereMeshIn(scene)).toBeUndefined()
		expect(disposal.happened, 'the video texture kept its GPU copy').toBe(true)
	})

	it('releases the sphere geometry and the video texture when it unmounts', () => {
		const { context, scene, advance, unmount } = render(Subject, { partID, resourceName })
		const { memory } = context.renderer.info
		const baselineGeometries = memory.geometries
		live().set('stream', new MediaStream())
		flushSync()
		const disposal = watchDisposal(videoTextureOf(sphereMeshIn(scene)))
		advance()
		expect(memory.geometries, 'the drawn sphere holds one geometry').toBe(baselineGeometries + 1)

		unmount()

		expect(memory.geometries).toBe(baselineGeometries)
		expect(disposal.happened, 'the video texture kept its GPU copy').toBe(true)
	})
})
