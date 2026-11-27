import type { Object3D } from 'three'

import { cleanup, render } from '@threlte/test'
import { commonApi } from '@viamrobotics/sdk'
import { tick } from 'svelte'
import { BackSide, Mesh, MeshBasicMaterial, SphereGeometry } from 'three'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../ThreeSixtyCameraView.svelte'

const textureLoads = vi.hoisted((): { pending: PromiseLike<unknown>[] } => ({ pending: [] }))

vi.mock('@threlte/extras', async (importOriginal) => {
	const actual = await importOriginal<typeof import('@threlte/extras')>()
	return {
		...actual,
		useTexture: (...args: Parameters<typeof actual.useTexture>) => {
			const store = actual.useTexture(...args)
			textureLoads.pending.push(store)
			return store
		},
	}
})

const textureLoaded = async () => {
	await tick()
	await Promise.all(textureLoads.pending.splice(0))
	await tick()
}

const imageOfSize = async (width: number, height: number, mimeType = 'image/png') => {
	const canvas = new OffscreenCanvas(width, height)
	canvas.getContext('2d')?.fillRect(0, 0, width, height)
	const blob = await canvas.convertToBlob({ type: mimeType })
	return { sourceName: 'color', mimeType, image: new Uint8Array(await blob.arrayBuffer()) }
}

const { capturedAt: CAPTURED_AT } = new commonApi.ResponseMetadata({ capturedAt: {} })
if (CAPTURED_AT === undefined) throw new Error('ResponseMetadata built no capturedAt')

const responseOf = (images: Awaited<ReturnType<typeof imageOfSize>>[]) => ({
	images,
	metadata: { capturedAt: CAPTURED_AT },
})

const sphereMeshIn = (root: Object3D) => {
	const found = root.getObjectByProperty('isMesh', true)
	return found instanceof Mesh ? found : undefined
}

const textureSizeOf = (mesh: Mesh | undefined) => {
	if (!(mesh?.material instanceof MeshBasicMaterial)) return undefined
	const image: unknown = mesh.material.map?.image
	if (!(image instanceof ImageBitmap || image instanceof HTMLImageElement)) return undefined
	return { width: image.width, height: image.height }
}

describe('<ThreeSixtyCameraView>', () => {
	beforeEach(() => {
		cleanup()
		textureLoads.pending.length = 0
	})

	it('draws no sphere without a frame', () => {
		const { scene } = render(Subject, { data: undefined })

		expect(sphereMeshIn(scene)).toBeUndefined()
	})

	it('paints the first image on the inside of a sphere once it decodes', async () => {
		const { scene } = render(Subject, { data: responseOf([await imageOfSize(16, 8)]) })

		await textureLoaded()
		expect(sphereMeshIn(scene), 'the sphere appears once the texture loads').toBeDefined()
		const mesh = sphereMeshIn(scene)
		expect(mesh?.geometry).toBeInstanceOf(SphereGeometry)
		expect(mesh?.material).toBeInstanceOf(MeshBasicMaterial)
		if (!(mesh?.material instanceof MeshBasicMaterial))
			throw new Error('The sphere has no basic material')
		expect(mesh.material.side).toBe(BackSide)
		expect(textureSizeOf(mesh)).toEqual({ width: 16, height: 8 })
	})

	it('takes the sphere from the coverage it is given', async () => {
		const coverage = {
			kind: 'gpano' as const,
			phiStart: 0,
			phiLength: Math.PI * 2,
			thetaStart: 1,
			thetaLength: 0.5,
		}
		const { scene } = render(Subject, { data: responseOf([await imageOfSize(16, 8)]), coverage })

		await textureLoaded()
		expect(sphereMeshIn(scene)).toBeDefined()
		const geometry = sphereMeshIn(scene)?.geometry
		expect(geometry instanceof SphereGeometry ? geometry.parameters : undefined).toMatchObject({
			thetaStart: 1,
			thetaLength: 0.5,
		})
	})

	it('removes the sphere when the frame goes away', async () => {
		const { scene, rerender } = render(Subject, {
			data: responseOf([await imageOfSize(16, 8)]),
		})
		await textureLoaded()
		expect(sphereMeshIn(scene), 'the sphere appears first').toBeDefined()

		await rerender({ data: undefined })

		await vi.waitFor(() => {
			expect(sphereMeshIn(scene)).toBeUndefined()
		})
	})

	it('revokes the frame object URL when the view unmounts', async () => {
		const create = vi.spyOn(URL, 'createObjectURL')
		const revoke = vi.spyOn(URL, 'revokeObjectURL')
		const { unmount } = render(Subject, { data: responseOf([await imageOfSize(16, 8)]) })
		await vi.waitFor(() => {
			expect(create, 'the frame gets a URL').toHaveBeenCalledTimes(1)
		})
		const url = create.mock.results[0]?.value
		expect(revoke, 'the URL stays while the frame shows').not.toHaveBeenCalledWith(url)

		unmount()

		expect(revoke).toHaveBeenCalledWith(url)
	})

	it('gives a frame with no mime type the JPEG type', async () => {
		const create = vi.spyOn(URL, 'createObjectURL')
		const frame = await imageOfSize(16, 8)

		render(Subject, { data: responseOf([{ ...frame, mimeType: '' }]) })

		await vi.waitFor(() => {
			expect(create).toHaveBeenCalledTimes(1)
		})
		const [blob] = create.mock.calls[0] ?? []
		expect(blob instanceof Blob ? blob.type : undefined).toBe('image/jpeg')
	})

	it('releases the sphere geometry and its texture when it unmounts', async () => {
		const { context, scene, advance, unmount } = render(Subject, {
			data: responseOf([await imageOfSize(16, 8)]),
		})
		const { memory } = context.renderer.info
		const baselineGeometries = memory.geometries
		const baselineTextures = memory.textures
		await textureLoaded()
		expect(sphereMeshIn(scene), 'the sphere appears first').toBeDefined()
		advance()
		expect(memory.geometries, 'the drawn sphere holds one geometry').toBe(baselineGeometries + 1)
		expect(memory.textures, 'the drawn sphere holds one texture').toBe(baselineTextures + 1)

		unmount()

		expect(memory.geometries).toBe(baselineGeometries)
		expect(memory.textures).toBe(baselineTextures)
	})
})
