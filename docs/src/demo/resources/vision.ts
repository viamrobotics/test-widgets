import type { PartialMessage } from '@bufbuild/protobuf'
import type { PointCloudObject } from '@viamrobotics/sdk/dist/gen/common/v1/common_pb'
import type { VisionService } from '@viamrobotics/sdk/dist/gen/service/vision/v1/vision_connect'

import { Code, ConnectError } from '@connectrpc/connect'

import { demoResourceName } from '../demo-identity'
import { defineDemoResource } from '../demo-resource'
import { objectPoints, SCENE_OBJECTS, type SceneObject } from '../media/demo-scene'
import { encodePointCloud, POINT_CLOUD_MIME_TYPE } from '../media/point-cloud'

/** Where the site serves the drawing of the demo scene, under its base path. */
const SCENE_IMAGE_PATH = 'demo/scene.png'
const SCENE_IMAGE_MIME_TYPE = 'image/png'

/** The size of the scene drawing, in pixels. */
const SCENE_IMAGE_WIDTH = 640
const SCENE_IMAGE_HEIGHT = 480

// The pinhole projection the scene drawing was made with, so boxes derived from it fit the drawing.
const FOCAL_LENGTH_PX = 540
const PRINCIPAL_X_PX = 320
const PRINCIPAL_Y_PX = 150

const MILLIMETERS_PER_METER = 1000

/** One confidence per scene object, in the objects' order. */
const DETECTION_CONFIDENCES = [0.94, 0.88, 0.79]

const CLASSIFICATIONS = [
	{ className: 'tabletop', confidence: 0.97 },
	{ className: 'packages', confidence: 0.81 },
	{ className: 'indoors', confidence: 0.64 },
]

/** The two ends of an object along each axis, as offsets in units of its size. */
const BOX_ENDS = [-0.5, 0.5]

/** The bounds of an object in the scene drawing, in its pixels. */
function projectBounds({ center, size }: SceneObject) {
	const corners = BOX_ENDS.flatMap((dx) =>
		BOX_ENDS.flatMap((dy) =>
			BOX_ENDS.map((dz) => {
				const depth = center.z + dz * size.z
				return {
					pixelX: PRINCIPAL_X_PX + (FOCAL_LENGTH_PX * (center.x + dx * size.x)) / depth,
					pixelY: PRINCIPAL_Y_PX + (FOCAL_LENGTH_PX * (center.y + dy * size.y)) / depth,
				}
			})
		)
	)
	const pixelXs = corners.map(({ pixelX }) => pixelX)
	const pixelYs = corners.map(({ pixelY }) => pixelY)
	return {
		xMin: Math.min(...pixelXs),
		yMin: Math.min(...pixelYs),
		xMax: Math.max(...pixelXs),
		yMax: Math.max(...pixelYs),
	}
}

/** The fixed detections, scaled from the scene drawing to an image of the given size. */
function detectionsFor(width: number, height: number) {
	const scaleX = width / SCENE_IMAGE_WIDTH
	const scaleY = height / SCENE_IMAGE_HEIGHT

	return SCENE_OBJECTS.map((object, index) => {
		const bounds = projectBounds(object)
		return {
			className: object.label,
			confidence: DETECTION_CONFIDENCES[index],
			xMin: BigInt(Math.round(bounds.xMin * scaleX)),
			yMin: BigInt(Math.round(bounds.yMin * scaleY)),
			xMax: BigInt(Math.round(bounds.xMax * scaleX)),
			yMax: BigInt(Math.round(bounds.yMax * scaleY)),
			xMinNormalized: bounds.xMin / SCENE_IMAGE_WIDTH,
			yMinNormalized: bounds.yMin / SCENE_IMAGE_HEIGHT,
			xMaxNormalized: bounds.xMax / SCENE_IMAGE_WIDTH,
			yMaxNormalized: bounds.yMax / SCENE_IMAGE_HEIGHT,
		}
	})
}

function cameraDetections() {
	return detectionsFor(SCENE_IMAGE_WIDTH, SCENE_IMAGE_HEIGHT)
}

/** One cloud and labeled box per scene object, the cloud in meters and the box in millimeters. */
function objectPointCloudsFor(cameraName: string): PartialMessage<PointCloudObject>[] {
	return SCENE_OBJECTS.map((object) => {
		const { center, size, label } = object
		return {
			pointCloud: encodePointCloud(objectPoints(object)),
			geometries: {
				referenceFrame: cameraName,
				geometries: [
					{
						label,
						center: {
							x: center.x * MILLIMETERS_PER_METER,
							y: center.y * MILLIMETERS_PER_METER,
							z: center.z * MILLIMETERS_PER_METER,
							oZ: 1,
						},
						geometryType: {
							case: 'box',
							value: {
								dimsMm: {
									x: size.x * MILLIMETERS_PER_METER,
									y: size.y * MILLIMETERS_PER_METER,
									z: size.z * MILLIMETERS_PER_METER,
								},
							},
						},
					},
				],
			},
		}
	})
}

async function fetchSceneImage(): Promise<Uint8Array<ArrayBuffer>> {
	const url = `${import.meta.env.BASE_URL}${SCENE_IMAGE_PATH}`
	try {
		const response = await fetch(url)
		if (!response.ok) {
			throw new Error(`HTTP ${response.status.toString()}`)
		}
		return new Uint8Array(await response.arrayBuffer())
	} catch (error) {
		const reason = error instanceof Error ? error.message : String(error)
		throw new ConnectError(
			`could not load ${url}: ${reason}`,
			Code.Unavailable,
			undefined,
			undefined,
			error
		)
	}
}

/**
 * The demo vision service. It reports the same results for every camera and image: the objects on
 * the demo table, whose drawing it returns as the captured image.
 */
export const demoResource = defineDemoResource<typeof VisionService>({
	type: 'service',
	subtype: 'vision',
	service: 'viam.service.vision.v1.VisionService',
	create: () => {
		const defaultCamera = demoResourceName('camera')
		let sceneImage: Promise<Uint8Array<ArrayBuffer>> | undefined

		// A failed load is forgotten, so the next capture tries again.
		function loadSceneImage(): Promise<Uint8Array<ArrayBuffer>> {
			sceneImage ??= fetchSceneImage().catch((error: unknown) => {
				sceneImage = undefined
				throw error
			})
			return sceneImage
		}

		return {
			handlers: {
				getDetections: (request) => ({
					detections: detectionsFor(Number(request.width), Number(request.height)),
				}),
				getDetectionsFromCamera: () => ({ detections: cameraDetections() }),
				getClassifications: (request) => ({
					classifications: CLASSIFICATIONS.slice(0, request.n),
				}),
				getClassificationsFromCamera: (request) => ({
					classifications: CLASSIFICATIONS.slice(0, request.n),
				}),
				getObjectPointClouds: (request) => ({
					mimeType: POINT_CLOUD_MIME_TYPE,
					objects: objectPointCloudsFor(request.cameraName || defaultCamera),
				}),
				captureAllFromCamera: async (request) => {
					const cameraName = request.cameraName || defaultCamera
					const image = request.returnImage
						? {
								sourceName: cameraName,
								mimeType: SCENE_IMAGE_MIME_TYPE,
								image: await loadSceneImage(),
							}
						: undefined

					return {
						image,
						detections: request.returnDetections ? cameraDetections() : [],
						classifications: request.returnClassifications ? CLASSIFICATIONS : [],
						objects: request.returnObjectPointClouds ? objectPointCloudsFor(cameraName) : [],
					}
				},
				getProperties: () => ({
					detectionsSupported: true,
					classificationsSupported: true,
					objectPointCloudsSupported: true,
					detections3dSupported: false,
					defaultCamera,
				}),
			},
		}
	},
})
