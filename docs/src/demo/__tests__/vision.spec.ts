import { VisionClient } from '@viamrobotics/sdk'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { demoResourceName } from '../demo-identity'
import { createDemoMachine, type DemoMachine } from '../demo-machine'

const NOTHING = {
	returnImage: false,
	returnDetections: false,
	returnClassifications: false,
	returnObjectPointClouds: false,
}

const IMAGE_BYTES = [1, 2, 3]
const BYTES_PER_POINT = 16
const XYZ_BYTE_OFFSETS = [0, 4, 8]
const LITTLE_ENDIAN = true
const MILLIMETERS_PER_METER = 1000

/** The middle of each axis of a binary PCD's points, and how far they span, in millimeters. */
function cloudExtentMm(pointCloud: Uint8Array) {
	const marker = 'DATA binary\n'
	const start = new TextDecoder().decode(pointCloud).indexOf(marker) + marker.length
	const view = new DataView(
		pointCloud.buffer,
		pointCloud.byteOffset + start,
		pointCloud.byteLength - start
	)
	const count = view.byteLength / BYTES_PER_POINT

	return XYZ_BYTE_OFFSETS.map((field) => {
		const values = Array.from(
			{ length: count },
			(_, index) =>
				view.getFloat32(index * BYTES_PER_POINT + field, LITTLE_ENDIAN) * MILLIMETERS_PER_METER
		)
		const min = Math.min(...values)
		const max = Math.max(...values)
		return { center: (min + max) / 2, size: max - min }
	})
}

describe('demo vision service', () => {
	let machine: DemoMachine | undefined

	afterEach(() => {
		machine?.dispose()
		machine = undefined
		vi.unstubAllGlobals()
	})

	function demoVision() {
		machine = createDemoMachine()
		return new VisionClient(machine.client, demoResourceName('vision'))
	}

	it('scales the detection boxes to the size of the chosen image', async () => {
		const vision = demoVision()

		const full = await vision.getDetections(new Uint8Array(), 640, 480, 'image/png')
		const scaled = await vision.getDetections(new Uint8Array(), 1280, 240, 'image/png')

		expect(full[0]).toMatchObject({
			className: 'crate',
			xMin: 13n,
			yMin: 169n,
			xMax: 214n,
			yMax: 297n,
		})
		expect(scaled[0]).toMatchObject({ xMin: 26n, yMin: 85n, xMax: 428n, yMax: 149n })
		expect(scaled[0]?.xMinNormalized).toBeCloseTo(0.0206, 3)
		expect(scaled[0]?.yMaxNormalized).toBeCloseTo(0.6193, 3)
	})

	it('limits classifications to the requested count', async () => {
		const vision = demoVision()

		const fromCamera = await vision.getClassificationsFromCamera('', 2)
		const fromImage = await vision.getClassifications(new Uint8Array(), 640, 480, 'image/png', 1)

		expect(fromCamera.map(({ className }) => className)).toEqual(['tabletop', 'packages'])
		expect(fromImage.map(({ className }) => className)).toEqual(['tabletop'])
	})

	it('leaves out of a capture what was not asked for, without loading the image', async () => {
		const fetch = vi.fn()
		vi.stubGlobal('fetch', fetch)
		const vision = demoVision()

		const capture = await vision.captureAllFromCamera('', { ...NOTHING, returnDetections: true })

		expect(capture.detections).toHaveLength(3)
		expect(capture.classifications).toEqual([])
		expect(capture.objectPointClouds).toEqual([])
		expect(capture.image).toBeUndefined()
		expect(fetch).not.toHaveBeenCalled()
	})

	it('loads the image once for a machine', async () => {
		const fetch = vi.fn(async () => new Response(new Uint8Array(IMAGE_BYTES)))
		vi.stubGlobal('fetch', fetch)
		const vision = demoVision()

		await vision.captureAllFromCamera('', { ...NOTHING, returnImage: true })
		const capture = await vision.captureAllFromCamera('', { ...NOTHING, returnImage: true })

		expect([...(capture.image?.image ?? [])]).toEqual(IMAGE_BYTES)
		expect(capture.detections).toEqual([])
		expect(fetch).toHaveBeenCalledTimes(1)
	})

	it('answers a failed image load as a ConnectError and tries again', async () => {
		const fetch = vi.fn(async () => new Response(null, { status: 404 }))
		vi.stubGlobal('fetch', fetch)
		const vision = demoVision()

		await expect(
			vision.captureAllFromCamera('', { ...NOTHING, returnImage: true })
		).rejects.toMatchObject({
			name: 'ConnectError',
			rawMessage: 'could not load /demo/scene.png: HTTP 404',
		})

		fetch.mockImplementation(async () => new Response(new Uint8Array(IMAGE_BYTES)))
		const capture = await vision.captureAllFromCamera('', { ...NOTHING, returnImage: true })

		expect([...(capture.image?.image ?? [])]).toEqual(IMAGE_BYTES)
	})

	it('reports each box geometry in millimeters around its cloud in meters', async () => {
		const vision = demoVision()

		const [crate] = await vision.getObjectPointClouds('')
		const geometry = crate?.geometries?.geometries[0]
		const extent = cloudExtentMm(crate?.pointCloud ?? new Uint8Array())

		expect(geometry?.center).toMatchObject({ x: -450, y: 175, z: 1250 })
		expect(geometry?.geometryType.value).toMatchObject({ dimsMm: { x: 350, y: 250, z: 300 } })
		for (const [axis, center] of [-450, 175, 1250].entries()) {
			expect(extent[axis]?.center).toBeCloseTo(center, 2)
		}
		for (const [axis, size] of [350, 250, 300].entries()) {
			expect(extent[axis]?.size).toBeCloseTo(size, 2)
		}
	})
})
