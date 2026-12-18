import type { RobotQueryData } from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'

import {
	Detection,
	EncoderPositionType,
	type JsonValue,
	Pose,
	PoseInFrame,
	type Resource,
	robotApi,
	type RobotClient,
	slamApi,
	stateMachineApi,
	type Struct,
	taskApi,
	Timestamp,
	Transform,
} from '@viamrobotics/sdk'

import { ResourceTriplets } from '../../resource-triplet.ts'

type ReadMethod = (command: Struct | Record<string, JsonValue>) => Promise<unknown>

export class ReadsClient implements Resource {
	[method: string]: ReadMethod | string
	readonly name: string

	constructor(_part: RobotClient, name: string) {
		this.name = name
	}

	async doCommand(): Promise<JsonValue> {
		return null
	}

	async getStatus(): Promise<JsonValue> {
		return null
	}
}

export type ResourceReads = Record<string, NonNullable<unknown>>

export interface RobotReads {
	frameSystemConfig?: RobotQueryData<'frameSystemConfig'>
	getPose?: RobotQueryData<'getPose'>
}

const FRAME_WIDTH = 640
const FRAME_HEIGHT = 360

async function encodeFrame(mimeType: string) {
	const canvas = new OffscreenCanvas(FRAME_WIDTH, FRAME_HEIGHT)
	const context = canvas.getContext('2d')
	if (!context) throw new Error('No 2D context to draw the frame')
	context.fillStyle = 'rgb(128 128 128)'
	context.fillRect(0, 0, FRAME_WIDTH, FRAME_HEIGHT)
	const blob = await canvas.convertToBlob({ type: mimeType })
	return new Uint8Array(await blob.arrayBuffer())
}

const frames = { jpeg: new Uint8Array(), png: new Uint8Array() }

export async function loadFrames() {
	frames.jpeg = await encodeFrame('image/jpeg')
	frames.png = await encodeFrame('image/png')
}

const pointCloud = new TextEncoder().encode(
	[
		'VERSION 0.7',
		'FIELDS x y z',
		'SIZE 4 4 4',
		'TYPE F F F',
		'COUNT 1 1 1',
		'WIDTH 2',
		'HEIGHT 1',
		'VIEWPOINT 0 0 0 1 0 0 0',
		'POINTS 2',
		'DATA ascii',
		'0 0 0',
		'1 1 1',
		'',
	].join('\n')
)

const readings = { temperature_c: 21.6, humidity_pct: 48.2, firmware: 'v2.4.1', uptime_s: 86_400 }

const sensorData = { getReadings: readings }

const movementSensorData = {
	getProperties: {
		positionSupported: true,
		orientationSupported: true,
		compassHeadingSupported: true,
		angularVelocitySupported: true,
		linearVelocitySupported: true,
		linearAccelerationSupported: true,
	},
	getPosition: {
		coordinate: { latitude: 40.123_456_7, longitude: -73.654_321_9 },
		altitudeM: 12.5,
	},
	getOrientation: { oX: 1.111, oY: 2.222, oZ: 3.333, theta: 45.678 },
	getCompassHeading: 123.456,
	getAngularVelocity: { x: 1.25, y: -2.5, z: 3.75 },
	getLinearVelocity: { x: 0.5, y: -1.5, z: 2.25 },
	getLinearAcceleration: { x: 9.81, y: -0.12, z: 0.34 },
	getAccuracy: { positionNmeaGgaFix: 4, positionHdop: 1.234, positionVdop: 4.567, accuracy: {} },
	getReadings: readings,
}

const powerSensorData = {
	getVoltage: [12.5, true],
	getCurrent: [1.5, false],
	getPower: 18.75,
	getBatteryPercent: 87.5,
	getProperties: { isBatteryPercentSupported: true },
	getReadings: readings,
}

const encoderData = {
	getProperties: { ticksCountSupported: true, angleDegreesSupported: true },
	getPosition: [123.456, EncoderPositionType.ANGLE_DEGREES],
}

const switchData = {
	getPosition: 1,
	getNumberOfPositions: [3, ['Off', 'Low', 'High']],
}

const inputControllerData = {
	getEvents: [
		{ control: 'AbsoluteX', value: 0.5 },
		{ control: 'AbsoluteY', value: -0.25 },
		{ control: 'ButtonSouth', value: 1 },
		{ control: 'ButtonEast', value: 0 },
	],
}

const cameraProperties = {
	supportsPcd: true,
	frameRate: 30,
	mimeTypes: ['image/jpeg', 'image/png'],
	intrinsicParameters: {
		widthPx: 640,
		heightPx: 360,
		focalXPx: 500.5,
		focalYPx: 500.5,
		centerXPx: 320,
		centerYPx: 180,
	},
	distortionParameters: { model: 'brown_conrady', parameters: [0.1, -0.2, 0.01, 0.02, 0.3] },
}

function cameraData() {
	return {
		getImages: { images: [{ sourceName: 'color', mimeType: 'image/jpeg', image: frames.jpeg }] },
		getPointCloud: pointCloud,
		getProperties: cameraProperties,
	}
}

function cameraIdleData() {
	return { getProperties: cameraProperties }
}

const visionDetections = [
	new Detection({
		xMin: 100n,
		yMin: 60n,
		xMax: 300n,
		yMax: 240n,
		confidence: 0.9,
		className: 'person',
	}),
]

const visionClassifications = [
	{ className: 'dog', confidence: 0.5 },
	{ className: 'dragon', confidence: 0.4 },
]

function visionData() {
	return {
		getProperties: {
			classificationsSupported: true,
			detectionsSupported: true,
			objectPointCloudsSupported: true,
			defaultCamera: 'camera-1',
		},
		captureAllFromCamera: {
			image: { image: frames.png, mimeType: 'image/png' },
			detections: visionDetections,
			classifications: visionClassifications,
		},
		getObjectPointClouds: [],
		getDetectionsFromCamera: visionDetections,
		getClassificationsFromCamera: visionClassifications,
	}
}

const visionPressFetchedMethods: ReadonlySet<string> = new Set([
	'captureAllFromCamera',
	'getObjectPointClouds',
])

function visionIdleData(): ResourceReads {
	return Object.fromEntries(
		Object.entries(visionData()).filter(([method]) => !visionPressFetchedMethods.has(method))
	)
}

const slamProperties = {
	cloudSlam: false,
	mappingMode: slamApi.MappingMode.UPDATE_EXISTING_MAP,
	internalStateFileType: '.pbstream',
	sensorInfo: [
		{ name: 'lidar-1', type: slamApi.SensorType.CAMERA },
		{ name: 'imu-1', type: slamApi.SensorType.MOVEMENT_SENSOR },
	],
}

const slamPosition = {
	pose: { x: 1234, y: 2345, z: 3456, oX: 0, oY: 0, oZ: 1, theta: 45 },
	componentReference: 'base-1',
}

function slamData() {
	return {
		getProperties: slamProperties,
		getPosition: slamPosition,
		getPointCloudMap: pointCloud,
	}
}

function slamIdleData() {
	return { getProperties: slamProperties, getPosition: slamPosition }
}

const audioInputData = {
	getProperties: { numChannels: 2, sampleRateHz: 48_000, supportedCodecs: ['pcm16', 'mp3'] },
}

const audioOutputData = {
	getProperties: { numChannels: 2, sampleRateHz: 48_000, supportedCodecs: ['pcm16', 'mp3'] },
}

const mlModelData = {
	metadata: {
		metadata: {
			name: 'person-detector',
			type: 'tflite_detector',
			description: 'Finds people in a frame',
			inputInfo: [
				{ name: 'image', dataType: 'uint8', shape: [1n, 320n, 320n, 3n], description: 'RGB frame' },
			],
			outputInfo: [
				{ name: 'scores', dataType: 'float32', shape: [1n, 10n], description: 'Confidence' },
			],
		},
	},
}

const chatModelData = {
	listModels: [
		{
			id: 'qwen3-27b-instruct',
			baseModel: '',
			contextLength: 32_768,
			supportsTools: true,
			supportsImages: false,
			supportsEmbeddings: true,
			supportsReasoning: true,
			isDefault: true,
		},
		{
			id: 'me',
			baseModel: 'qwen3-27b-instruct',
			contextLength: 32_768,
			supportsTools: true,
			supportsImages: false,
			supportsEmbeddings: false,
			supportsReasoning: true,
			isDefault: false,
		},
	],
}

const pose = new Pose({ x: 1, y: 2, z: 3, oX: 0, oY: 0, oZ: 1, theta: 0 })

const worldPose = new PoseInFrame({ pose, referenceFrame: 'world' })

const armData = {
	getProperties: { supportManualMode: true, supportCartesianCommands: true },
	getManualMode: false,
	getJointPositions: { values: [0, 10, 20, 30, 40, 50] },
	getEndPosition: pose,
	isMoving: true,
}

const armRobotData: RobotReads = {
	frameSystemConfig: [],
	getPose: worldPose,
}

const frameSystemConfig: RobotQueryData<'frameSystemConfig'> = [
	new robotApi.FrameSystemConfig({
		frame: new Transform({
			referenceFrame: 'arm-1',
			poseInObserverFrame: new PoseInFrame({ referenceFrame: 'world' }),
		}),
	}),
]

const ARM_JOINT_COUNT = 6
const ARM_JOINT_LIMIT_DEGREES = 180

const armControlsData = {
	...armData,
	getKinematics: {
		kinematicParamType: 'SVA',
		joints: Array.from({ length: ARM_JOINT_COUNT }, () => ({
			min: -ARM_JOINT_LIMIT_DEGREES,
			max: ARM_JOINT_LIMIT_DEGREES,
		})),
	},
}

const armControlsRobotData: RobotReads = {
	...armRobotData,
	frameSystemConfig,
}

const motorData = {
	getProperties: { positionReporting: true },
	getPosition: 12.3456,
	isPowered: [true, 0.5],
	isMoving: true,
}

const baseData = {
	isMoving: true,
	getProperties: { widthMeters: 0.4, turningRadiusMeters: 0.2, wheelCircumferenceMeters: 0.3 },
}

const gripperData = {
	getCurrentInputs: [0.25, 0.5],
	isHoldingSomething: { isHoldingSomething: false },
	isMoving: true,
	getProperties: { percentOpenSupported: true },
	getPercentOpen: 0.42,
}

const gantryData = {
	getPosition: [123.456, 234.567, 345.678],
	getLengths: [1000, 1000, 1000],
	isMoving: true,
}

const servoData = { getPosition: 90, isMoving: true }

const fixtureTime = Timestamp.fromDate(new Date(2026, 0, 1, 12, 30, 15))

const stateMachineDefinition = stateMachineApi.GetDefinitionResponse.fromJson({
	initial: 'idle',
	events: ['start', 'stop', 'resume'],
	on: { stop: { kind: 'TRANSITION_TARGET_KIND_STATE', path: ['idle'] } },
	states: [
		{ path: ['idle'], on: { start: { kind: 'TRANSITION_TARGET_KIND_STATE', path: ['playing'] } } },
		{
			path: ['playing'],
			initial: 'wait-human-move',
			on: { resume: { kind: 'TRANSITION_TARGET_KIND_HISTORY' } },
		},
		{ path: ['playing', 'wait-human-move'], task: 'wait-human-move' },
	],
})

const stateMachineTransition = stateMachineApi.Transition.fromJson({
	fromPath: ['idle'],
	toPath: ['playing', 'wait-human-move'],
	trigger: 'start',
	source: 'TRANSITION_SOURCE_EVENT',
	seq: '1',
	taskResult: { outcome: 'done' },
})

const stateMachineData = {
	getState: stateMachineApi.GetStateResponse.fromJson({
		path: ['playing', 'wait-human-move'],
		status: 'STATUS_RUNNING',
		context: { side: 'white', moves: 12 },
		jobId: 'job-7',
		seq: '7',
		taskProgress: { message: 'Waiting for the human move', fraction: 0.4 },
	}),
	getDefinition: stateMachineDefinition,
	getHistory: [
		new stateMachineApi.JobHistory({
			jobId: 'job-7',
			startedAt: fixtureTime,
			transitions: [stateMachineTransition],
		}),
	],
}

const taskData = {
	getTaskStatus: new taskApi.GetTaskStatusResponse({
		phase: taskApi.Phase.RUNNING,
		startedAt: fixtureTime,
		progress: new taskApi.Progress({ message: 'Moving to the board', fraction: 0.25 }),
		lastResult: new taskApi.Result({ outcome: 'done' }),
	}),
}

const motionRobotData: RobotReads = {
	frameSystemConfig,
	getPose: worldPose,
}

interface ResourceFixture {
	resourceName: string
	data: () => ResourceReads
	robot?: () => RobotReads
}

export const resourceFixtures: Record<string, ResourceFixture> = {
	[ResourceTriplets.Arm]: {
		resourceName: 'arm-1',
		data: () => armData,
		robot: () => armRobotData,
	},
	[ResourceTriplets.AudioInput]: { resourceName: 'audio-input-1', data: () => audioInputData },
	[ResourceTriplets.AudioOutput]: { resourceName: 'audio-output-1', data: () => audioOutputData },
	[ResourceTriplets.Base]: { resourceName: 'base-1', data: () => baseData },
	[ResourceTriplets.Board]: { resourceName: 'board-1', data: () => ({}) },
	[ResourceTriplets.Button]: { resourceName: 'button-1', data: () => ({}) },
	[ResourceTriplets.Camera]: { resourceName: 'camera-1', data: cameraData },
	[ResourceTriplets.ChatModel]: { resourceName: 'chat-model-1', data: () => chatModelData },
	[ResourceTriplets.Discovery]: { resourceName: 'discovery-1', data: () => ({}) },
	[ResourceTriplets.Encoder]: { resourceName: 'encoder-1', data: () => encoderData },
	[ResourceTriplets.Gantry]: { resourceName: 'gantry-1', data: () => gantryData },
	[ResourceTriplets.Gripper]: { resourceName: 'gripper-1', data: () => gripperData },
	[ResourceTriplets.InputController]: {
		resourceName: 'input-controller-1',
		data: () => inputControllerData,
	},
	[ResourceTriplets.MLModel]: { resourceName: 'ml-model-1', data: () => mlModelData },
	[ResourceTriplets.Motion]: {
		resourceName: 'motion-1',
		data: () => ({}),
		robot: () => motionRobotData,
	},
	[ResourceTriplets.Motor]: { resourceName: 'motor-1', data: () => motorData },
	[ResourceTriplets.MovementSensor]: {
		resourceName: 'movement-sensor-1',
		data: () => movementSensorData,
	},
	[ResourceTriplets.PowerSensor]: { resourceName: 'power-sensor-1', data: () => powerSensorData },
	[ResourceTriplets.Sensor]: { resourceName: 'sensor-1', data: () => sensorData },
	[ResourceTriplets.Servo]: { resourceName: 'servo-1', data: () => servoData },
	[ResourceTriplets.Slam]: { resourceName: 'slam-1', data: slamData },
	[ResourceTriplets.StateMachine]: {
		resourceName: 'state-machine-1',
		data: () => stateMachineData,
	},
	[ResourceTriplets.Switch]: { resourceName: 'switch-1', data: () => switchData },
	[ResourceTriplets.Task]: { resourceName: 'task-1', data: () => taskData },
	[ResourceTriplets.Vision]: { resourceName: 'vision-1', data: visionData },
}

export const widgetRobotOverrides: Record<string, () => RobotReads> = {
	[`${ResourceTriplets.Arm}.jog`]: () => armControlsRobotData,
	[`${ResourceTriplets.Arm}.joints`]: () => armControlsRobotData,
	[`${ResourceTriplets.Arm}.moveToJointPositions`]: () => armControlsRobotData,
}

export const widgetDataOverrides: Record<string, () => ResourceReads> = {
	[`${ResourceTriplets.Arm}.jog`]: () => armControlsData,
	[`${ResourceTriplets.Arm}.joints`]: () => armControlsData,
	[`${ResourceTriplets.Arm}.moveToJointPositions`]: () => armControlsData,
	[`${ResourceTriplets.Motor}.quickMove`]: () => ({
		...motorData,
		getProperties: { positionReporting: false },
	}),
	[`${ResourceTriplets.Camera}.getImages`]: cameraIdleData,
	[`${ResourceTriplets.Camera}.getStatus`]: () => ({
		getStatus: { state: 'streaming', frames: { delivered: 1240, dropped: 3 } },
	}),
	[`${ResourceTriplets.Camera}.getPointCloud`]: cameraIdleData,
	[`${ResourceTriplets.Vision}.captureAllFromCamera`]: visionIdleData,
	[`${ResourceTriplets.Vision}.getObjectPointClouds`]: visionIdleData,
	[`${ResourceTriplets.Slam}.getPointCloudMap`]: slamIdleData,
	[`${ResourceTriplets.Slam}.getInternalState`]: slamIdleData,
}
