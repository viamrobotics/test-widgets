import { ResourceName } from '@viamrobotics/sdk'
import { describe, expect, it } from 'vitest'

import { POSE_TWO_COLUMN_PX } from '../components/pose-editor-breakpoints.ts'
import {
	Arm,
	AudioInput,
	AudioOutput,
	Base,
	Board,
	Button,
	Camera,
	ChatModel,
	Discovery,
	Encoder,
	Gantry,
	Gripper,
	InputController,
	MLModel,
	Motion,
	Motor,
	MovementSensor,
	PowerSensor,
	Sensor,
	Servo,
	Slam,
	StateMachine,
	Switch,
	Task,
	Vision,
} from '../index.ts'
import { isKnownResource } from '../is-known-resource.ts'
import { ResourceTriplets } from '../resource-triplet.ts'
import { resourceWidgets, widgetsForResource } from '../resource-widgets.ts'
import { showResourceWidget } from '../show-resource-widget.ts'
import { WIDTH_CLASS_PX } from '../widget-size.ts'

const resourceCases: ResourceCase[] = [
	{
		label: 'Arm',
		namespace: Arm,
		triplet: ResourceTriplets.Arm,
	},
	{
		label: 'AudioInput',
		namespace: AudioInput,
		triplet: ResourceTriplets.AudioInput,
	},
	{
		label: 'AudioOutput',
		namespace: AudioOutput,
		triplet: ResourceTriplets.AudioOutput,
	},
	{
		label: 'Base',
		namespace: Base,
		triplet: ResourceTriplets.Base,
	},
	{
		label: 'Board',
		namespace: Board,
		triplet: ResourceTriplets.Board,
	},
	{ label: 'Button', namespace: Button, triplet: ResourceTriplets.Button },
	{
		label: 'Camera',
		namespace: Camera,
		triplet: ResourceTriplets.Camera,
	},
	{
		label: 'Discovery',
		namespace: Discovery,
		triplet: ResourceTriplets.Discovery,
	},
	{
		label: 'Encoder',
		namespace: Encoder,
		triplet: ResourceTriplets.Encoder,
	},
	{
		label: 'Gantry',
		namespace: Gantry,
		triplet: ResourceTriplets.Gantry,
	},
	{
		label: 'Gripper',
		namespace: Gripper,
		triplet: ResourceTriplets.Gripper,
	},
	{
		label: 'InputController',
		namespace: InputController,
		triplet: ResourceTriplets.InputController,
	},
	{
		label: 'ChatModel',
		namespace: ChatModel,
		triplet: ResourceTriplets.ChatModel,
	},
	{
		label: 'MLModel',
		namespace: MLModel,
		triplet: ResourceTriplets.MLModel,
	},
	{ label: 'Motion', namespace: Motion, triplet: ResourceTriplets.Motion },
	{
		label: 'Motor',
		namespace: Motor,
		triplet: ResourceTriplets.Motor,
	},
	{
		label: 'MovementSensor',
		namespace: MovementSensor,
		triplet: ResourceTriplets.MovementSensor,
	},
	{
		label: 'Navigation',
		namespace: {},
		triplet: ResourceTriplets.Navigation,
	},
	{
		label: 'PowerSensor',
		namespace: PowerSensor,
		triplet: ResourceTriplets.PowerSensor,
	},
	{ label: 'Sensor', namespace: Sensor, triplet: ResourceTriplets.Sensor },
	{
		label: 'Servo',
		namespace: Servo,
		triplet: ResourceTriplets.Servo,
	},
	{
		label: 'Slam',
		namespace: Slam,
		triplet: ResourceTriplets.Slam,
	},
	{
		label: 'StateMachine',
		namespace: StateMachine,
		triplet: ResourceTriplets.StateMachine,
	},
	{
		label: 'Switch',
		namespace: Switch,
		triplet: ResourceTriplets.Switch,
	},
	{ label: 'Task', namespace: Task, triplet: ResourceTriplets.Task },
	{
		label: 'Vision',
		namespace: Vision,
		triplet: ResourceTriplets.Vision,
	},
]

const widthOrder = [...Object.keys(WIDTH_CLASS_PX), 'fill']

interface ResourceCase {
	label: string
	namespace: Record<string, unknown>
	triplet: keyof typeof resourceWidgets
}

function resourceName(namespace: string, type: string, subtype: string): ResourceName {
	return new ResourceName({ namespace, type, subtype, name: 'test' })
}

function camelCase(member: string): string {
	return member.charAt(0).toLowerCase() + member.slice(1)
}

describe('resourceWidgets', () => {
	it.each([
		{
			label: 'Arm.MoveToPosition',
			entry: resourceWidgets[ResourceTriplets.Arm].widgets.moveToPosition,
		},
		{ label: 'Motion.Move', entry: resourceWidgets[ResourceTriplets.Motion].widgets.move },
	])('lets $label grow wide enough for every pose field layout', ({ entry }) => {
		const { max } = entry.size.width
		const maxWidth = max === 'fill' ? Number.POSITIVE_INFINITY : WIDTH_CLASS_PX[max]

		expect(maxWidth).toBeGreaterThanOrEqual(POSE_TWO_COLUMN_PX)
	})

	it.each(resourceCases)(
		'maps each $label namespace member to the camelCase key holding that component',
		({ namespace, triplet }) => {
			const widgets: Record<string, { component: unknown }> = resourceWidgets[triplet].widgets
			const expectedByKey = Object.fromEntries(
				Object.entries(namespace).map(([member, component]) => [camelCase(member), component])
			)

			expect(Object.keys(widgets).toSorted()).toEqual(Object.keys(expectedByKey).toSorted())
			const mismatches = Object.entries(widgets)
				.filter(([key, widget]) => widget.component !== expectedByKey[key])
				.map(([key]) => key)

			expect(mismatches).toEqual([])
		}
	)

	it('never sets a width.max below its width.min', () => {
		const inverted: string[] = []
		for (const [triplet, entry] of Object.entries(resourceWidgets)) {
			for (const [key, { size }] of Object.entries(entry.widgets)) {
				if (widthOrder.indexOf(size.width.max) < widthOrder.indexOf(size.width.min)) {
					inverted.push(`${triplet} ${key}`)
				}
			}
		}

		expect(inverted).toEqual([])
	})

	it.each([
		{ triplet: ResourceTriplets.Motor, key: 'quickMove' },
		{ triplet: ResourceTriplets.Switch, key: 'setPosition' },
	])(
		'marks $triplet $key as a control though an SDK method shares its name',
		({ triplet, key }) => {
			const widgets: Record<string, { kind: string }> = resourceWidgets[triplet].widgets

			expect(widgets[key]?.kind).toBe('control')
		}
	)
})

describe('widgetsForResource', () => {
	it('returns the entry for a registered resource', () => {
		const entry = widgetsForResource(resourceName('rdk', 'component', 'arm'))

		expect(entry).toBe(resourceWidgets[ResourceTriplets.Arm])
	})

	it('returns an entry with empty widgets for Navigation', () => {
		const entry = widgetsForResource(resourceName('rdk', 'service', 'navigation'))

		expect(entry?.widgets).toEqual({})
	})

	it('returns undefined for a recognized resource with no widgets', () => {
		expect(widgetsForResource(resourceName('rdk', 'service', 'shell'))).toBeUndefined()
	})

	it('returns undefined for an unrecognized resource', () => {
		expect(widgetsForResource(resourceName('acme', 'component', 'widget'))).toBeUndefined()
	})
})

describe('isKnownResource', () => {
	it.each([
		{ label: 'an arm', resource: resourceName('rdk', 'component', 'arm'), expected: true },
		{
			label: 'a shell, which has no widget',
			resource: resourceName('rdk', 'service', 'shell'),
			expected: true,
		},
		{
			label: 'an acme widget',
			resource: resourceName('acme', 'component', 'widget'),
			expected: false,
		},
	])('is $expected for $label', ({ resource, label, expected }) => {
		expect(isKnownResource(resource), label).toBe(expected)
	})
})

describe('showResourceWidget', () => {
	it.each([
		{ label: 'arm', resource: resourceName('rdk', 'component', 'arm'), expected: true },
		{ label: 'motion', resource: resourceName('rdk', 'service', 'motion'), expected: false },
		{ label: 'shell', resource: resourceName('rdk', 'service', 'shell'), expected: false },
		{
			label: 'data manager',
			resource: resourceName('rdk', 'service', 'data_manager'),
			expected: false,
		},
		{ label: 'sensors', resource: resourceName('rdk', 'service', 'sensors'), expected: false },
		{
			label: 'rdk-internal',
			resource: resourceName('rdk-internal', 'service', 'foo'),
			expected: false,
		},
	])('is $expected for $label', ({ resource, label, expected }) => {
		expect(showResourceWidget(resource), label).toBe(expected)
	})
})
