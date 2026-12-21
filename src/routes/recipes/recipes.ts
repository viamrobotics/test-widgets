import type { Component } from 'svelte'

import { ResourceTriplets } from '#lib/resource-triplet.js'

import ArmControlInterface from './arm/control-interface.svelte'
import ArmTestCard from './arm/test-card.svelte'
import AudioInputControlInterface from './audio-input/control-interface.svelte'
import AudioInputTestCard from './audio-input/test-card.svelte'
import AudioOutputControlInterface from './audio-output/control-interface.svelte'
import AudioOutputTestCard from './audio-output/test-card.svelte'
import BaseControlInterface from './base/control-interface.svelte'
import BaseTestCard from './base/test-card.svelte'
import BoardControlInterface from './board/control-interface.svelte'
import BoardTestCard from './board/test-card.svelte'
import ButtonTestCard from './button/test-card.svelte'
import CameraControlInterface from './camera/control-interface.svelte'
import CameraStream from './camera/stream.svelte'
import CameraTestCard from './camera/test-card.svelte'
import ChatModelTestCard from './chat-model/test-card.svelte'
import DiscoveryControlInterface from './discovery/control-interface.svelte'
import DiscoveryTestCard from './discovery/test-card.svelte'
import EncoderControlInterface from './encoder/control-interface.svelte'
import EncoderTestCard from './encoder/test-card.svelte'
import GantryControlInterface from './gantry/control-interface.svelte'
import GantryTestCard from './gantry/test-card.svelte'
import GripperControlInterface from './gripper/control-interface.svelte'
import GripperTestCard from './gripper/test-card.svelte'
import InputControllerControlInterface from './input-controller/control-interface.svelte'
import InputControllerTestCard from './input-controller/test-card.svelte'
import MLModelTestCard from './ml-model/test-card.svelte'
import MotionTestCard from './motion/test-card.svelte'
import MotorControlInterface from './motor/control-interface.svelte'
import MotorTestCard from './motor/test-card.svelte'
import MovementSensorMap from './movement-sensor/map.svelte'
import MovementSensorTestCard from './movement-sensor/test-card.svelte'
import PowerSensorLiveHistory from './power-sensor/live-history.svelte'
import PowerSensorTestCard from './power-sensor/test-card.svelte'
import SensorTestCard from './sensor/test-card.svelte'
import ServoControlInterface from './servo/control-interface.svelte'
import ServoTestCard from './servo/test-card.svelte'
import SlamControlInterface from './slam/control-interface.svelte'
import SlamTestCard from './slam/test-card.svelte'
import StateMachineTestCard from './state-machine/test-card.svelte'
import SwitchControlInterface from './switch/control-interface.svelte'
import SwitchTestCard from './switch/test-card.svelte'
import TaskTestCard from './task/test-card.svelte'
import VisionControlInterface from './vision/control-interface.svelte'
import VisionTestCard from './vision/test-card.svelte'

/** The recipes the docs print, by resource API triplet, in the order the docs page shows them. */
export const recipes: ReadonlyMap<string, ResourceRecipes> = new Map([
	[
		ResourceTriplets.Arm,
		{
			slug: 'arm',
			recipes: [
				{ id: 'test-card', label: 'Test card', component: ArmTestCard },
				{ id: 'control-interface', label: 'Control interface', component: ArmControlInterface },
			],
		},
	],
	[
		ResourceTriplets.AudioInput,
		{
			slug: 'audio-input',
			recipes: [
				{ id: 'test-card', label: 'Test card', component: AudioInputTestCard },
				{
					id: 'control-interface',
					label: 'Control interface',
					component: AudioInputControlInterface,
				},
			],
		},
	],
	[
		ResourceTriplets.AudioOutput,
		{
			slug: 'audio-output',
			recipes: [
				{ id: 'test-card', label: 'Test card', component: AudioOutputTestCard },
				{
					id: 'control-interface',
					label: 'Control interface',
					component: AudioOutputControlInterface,
				},
			],
		},
	],
	[
		ResourceTriplets.Base,
		{
			slug: 'base',
			recipes: [
				{ id: 'test-card', label: 'Test card', component: BaseTestCard },
				{ id: 'control-interface', label: 'Control interface', component: BaseControlInterface },
			],
		},
	],
	[
		ResourceTriplets.Board,
		{
			slug: 'board',
			recipes: [
				{ id: 'test-card', label: 'Test card', component: BoardTestCard },
				{ id: 'control-interface', label: 'Control interface', component: BoardControlInterface },
			],
		},
	],
	[
		ResourceTriplets.Button,
		{
			slug: 'button',
			recipes: [{ id: 'test-card', label: 'Test card', component: ButtonTestCard }],
		},
	],
	[
		ResourceTriplets.Camera,
		{
			slug: 'camera',
			recipes: [
				{ id: 'test-card', label: 'Test card', component: CameraTestCard },
				{ id: 'control-interface', label: 'Control interface', component: CameraControlInterface },
				{ id: 'stream', label: 'Stream', component: CameraStream },
			],
		},
	],
	[
		ResourceTriplets.Discovery,
		{
			slug: 'discovery',
			recipes: [
				{ id: 'test-card', label: 'Test card', component: DiscoveryTestCard },
				{
					id: 'control-interface',
					label: 'Control interface',
					component: DiscoveryControlInterface,
				},
			],
		},
	],
	[
		ResourceTriplets.Encoder,
		{
			slug: 'encoder',
			recipes: [
				{ id: 'test-card', label: 'Test card', component: EncoderTestCard },
				{ id: 'control-interface', label: 'Control interface', component: EncoderControlInterface },
			],
		},
	],
	[
		ResourceTriplets.Gantry,
		{
			slug: 'gantry',
			recipes: [
				{ id: 'test-card', label: 'Test card', component: GantryTestCard },
				{ id: 'control-interface', label: 'Control interface', component: GantryControlInterface },
			],
		},
	],
	[
		ResourceTriplets.Gripper,
		{
			slug: 'gripper',
			recipes: [
				{ id: 'test-card', label: 'Test card', component: GripperTestCard },
				{ id: 'control-interface', label: 'Control interface', component: GripperControlInterface },
			],
		},
	],
	[
		ResourceTriplets.InputController,
		{
			slug: 'input-controller',
			recipes: [
				{ id: 'test-card', label: 'Test card', component: InputControllerTestCard },
				{
					id: 'control-interface',
					label: 'Control interface',
					component: InputControllerControlInterface,
				},
			],
		},
	],
	[
		ResourceTriplets.ChatModel,
		{
			slug: 'chat-model',
			recipes: [{ id: 'test-card', label: 'Test card', component: ChatModelTestCard }],
		},
	],
	[
		ResourceTriplets.MLModel,
		{
			slug: 'ml-model',
			recipes: [{ id: 'test-card', label: 'Test card', component: MLModelTestCard }],
		},
	],
	[
		ResourceTriplets.Motion,
		{
			slug: 'motion',
			recipes: [{ id: 'test-card', label: 'Test card', component: MotionTestCard }],
		},
	],
	[
		ResourceTriplets.Motor,
		{
			slug: 'motor',
			recipes: [
				{ id: 'test-card', label: 'Test card', component: MotorTestCard },
				{ id: 'control-interface', label: 'Control interface', component: MotorControlInterface },
			],
		},
	],
	[
		ResourceTriplets.MovementSensor,
		{
			slug: 'movement-sensor',
			recipes: [
				{ id: 'test-card', label: 'Test card', component: MovementSensorTestCard },
				{ id: 'map', label: 'Map', component: MovementSensorMap },
			],
		},
	],
	[
		ResourceTriplets.PowerSensor,
		{
			slug: 'power-sensor',
			recipes: [
				{ id: 'test-card', label: 'Test card', component: PowerSensorTestCard },
				{ id: 'live-history', label: 'Live history', component: PowerSensorLiveHistory },
			],
		},
	],
	[
		ResourceTriplets.Sensor,
		{
			slug: 'sensor',
			recipes: [{ id: 'test-card', label: 'Test card', component: SensorTestCard }],
		},
	],
	[
		ResourceTriplets.Servo,
		{
			slug: 'servo',
			recipes: [
				{ id: 'test-card', label: 'Test card', component: ServoTestCard },
				{ id: 'control-interface', label: 'Control interface', component: ServoControlInterface },
			],
		},
	],
	[
		ResourceTriplets.Slam,
		{
			slug: 'slam',
			recipes: [
				{ id: 'test-card', label: 'Test card', component: SlamTestCard },
				{ id: 'control-interface', label: 'Control interface', component: SlamControlInterface },
			],
		},
	],
	[
		ResourceTriplets.StateMachine,
		{
			slug: 'state-machine',
			recipes: [{ id: 'test-card', label: 'Test card', component: StateMachineTestCard }],
		},
	],
	[
		ResourceTriplets.Switch,
		{
			slug: 'switch',
			recipes: [
				{ id: 'test-card', label: 'Test card', component: SwitchTestCard },
				{ id: 'control-interface', label: 'Control interface', component: SwitchControlInterface },
			],
		},
	],
	[
		ResourceTriplets.Task,
		{
			slug: 'task',
			recipes: [{ id: 'test-card', label: 'Test card', component: TaskTestCard }],
		},
	],
	[
		ResourceTriplets.Vision,
		{
			slug: 'vision',
			recipes: [
				{ id: 'test-card', label: 'Test card', component: VisionTestCard },
				{ id: 'control-interface', label: 'Control interface', component: VisionControlInterface },
			],
		},
	],
])

export interface RecipeProps {
	partID: string
	resourceName: string
}

/** One recipe on a resource's docs page, such as its test card. */
export interface Recipe {
	/** The file name under the resource's folder, without `.svelte`, such as `test-card`. */
	id: string
	label: string
	component: Component<RecipeProps>
}

export interface ResourceRecipes {
	/** The folder under `src/routes/recipes/` and the docs page under `/recipes/`. */
	slug: string
	recipes: Recipe[]
}
