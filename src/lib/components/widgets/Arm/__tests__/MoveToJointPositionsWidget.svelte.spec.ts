import type { GetKinematicsResult, KinematicsData } from '@viamrobotics/sdk'

import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { armApi, ArmClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/__fixtures__/InWidgetsProvider.svelte'
import {
	mutationCall,
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Subject from '../MoveToJointPositionsWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const kinematics = (joints: { min: number; max: number }[]): KinematicsData => ({
	name: 'test-arm',
	kinematic_param_type: 'SVA',
	joints: joints.map(({ min, max }, index) => ({
		id: `joint-${index}`,
		type: 'revolute',
		parent: 'world',
		axis: { x: 0, y: 0, z: 1 },
		min,
		max,
	})),
	links: [],
})

const jointPositions = (values: number[]) => new armApi.JointPositions({ values })

const stageKinematics = (result: GetKinematicsResult) => {
	stageQuery(ArmClient, 'getKinematics', { data: result })
}

const renderSubject = () =>
	render(InWidgetsProvider, {
		props: { component: Subject, props: { partID: 'test-part', resourceName: 'test-arm' } },
	})

const switchToJointPositions = () =>
	userEvent.click(screen.getByRole('radio', { name: 'Joint Positions' }))

describe('Arm move-to-joint-positions widget', () => {
	it.each([
		{
			name: 'that carries meshes',
			result: {
				kinematicsData: kinematics([
					{ min: -90, max: 90 },
					{ min: -45, max: 45 },
				]),
				meshesByUrdfFilepath: {},
			},
		},
		{
			name: 'without meshes',
			result: kinematics([
				{ min: -90, max: 90 },
				{ min: -45, max: 45 },
			]),
		},
	])('takes the joint limits from a kinematics result $name', async ({ result }) => {
		stageQuery(ArmClient, 'getJointPositions', { data: jointPositions([0, 10]) })
		stageKinematics(result)
		renderSubject()

		await switchToJointPositions()

		expect(
			screen
				.getAllByRole('slider')
				.map((slider) => [slider.getAttribute('min'), slider.getAttribute('max')]),
			'min and max of each slider'
		).toEqual([
			['-90', '90'],
			['-45', '45'],
		])
	})

	it('renders the MoveToJointPositions section heading', () => {
		renderSubject()

		expect(screen.getByRole('heading', { name: 'MoveToJointPositions' })).toBeInTheDocument()
	})

	it('reads getKinematics once, since the kinematics do not change while the arm runs', () => {
		renderSubject()

		expect(queryRequest('getKinematics').options.refetchInterval).toBe(false)
	})

	describe('Move arm', () => {
		const sendMove = async () => {
			stageQuery(ArmClient, 'getJointPositions', { data: jointPositions([0, 10]) })
			stageKinematics(
				kinematics([
					{ min: -180, max: 180 },
					{ min: -180, max: 180 },
				])
			)
			renderSubject()
			await switchToJointPositions()
			await fireEvent.input(screen.getByRole('spinbutton', { name: 'Joint 0' }), {
				target: { value: '45' },
			})
			await userEvent.click(screen.getByRole('button', { name: /move arm/iu }))
		}

		it('sends the typed positions through the moveToJointPositions mutation', async () => {
			await sendMove()

			expect(mutationCall('moveToJointPositions').args).toEqual([[45, 10]])
		})

		it('lists no error once the move succeeds', async () => {
			await sendMove()

			await mutationCall('moveToJointPositions').resolve()

			expect(screen.queryByRole('button', { name: /error, copy to clipboard/iu })).toBeNull()
		})

		it('lists the error when the move fails', async () => {
			await sendMove()

			await mutationCall('moveToJointPositions').reject(new Error('arm offline'))

			expect(
				screen.getByRole('button', { name: 'MoveToJointPositions: 1 error, copy to clipboard' })
			).toBeInTheDocument()
		})
	})

	it('holds Move arm back while the arm is moving', async () => {
		stageQuery(ArmClient, 'getJointPositions', { data: jointPositions([0]) })
		stageKinematics(kinematics([{ min: -180, max: 180 }]))
		stageQuery(ArmClient, 'isMoving', { data: true })
		renderSubject()

		await switchToJointPositions()

		expect(screen.getByRole('button', { name: /move arm/iu })).toHaveAccessibleDescription(
			'Wait for the arm to stop moving.'
		)
	})

	it('lists the error when the joint positions fail to load', () => {
		stageQuery(ArmClient, 'getJointPositions', { error: new Error('arm offline') })
		renderSubject()

		expect(
			screen.getByRole('button', { name: 'MoveToJointPositions: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})

	it('gives the editor plus or minus 180 limits when the kinematics fail to load', async () => {
		stageQuery(ArmClient, 'getJointPositions', { data: jointPositions([0]) })
		stageQuery(ArmClient, 'getKinematics', { error: new Error('no kinematics') })
		renderSubject()

		await switchToJointPositions()

		const slider = screen.getByRole('slider')
		expect([slider.getAttribute('min'), slider.getAttribute('max')]).toEqual(['-180', '180'])
	})
})

describe('Arm move-to-joint-positions widget in a 320 px pane', () => {
	const stageSixJoints = () => {
		stageQuery(ArmClient, 'getJointPositions', {
			data: jointPositions([0, 60, -179.9, 10, 90, -0.5]),
		})
		stageKinematics(kinematics(Array.from({ length: 6 }, () => ({ min: -180, max: 180 }))))
		stageQuery(ArmClient, 'isMoving', { data: false })
	}

	const jogButtons = () => screen.getAllByRole('button', { name: /^\+5°, Joint \d/u })
	const sliders = () => screen.getAllByRole('slider')

	it.each([
		{
			mode: 'Jogging',
			unit: 'degrees',
			edited: false,
			arrange: async () => {},
			drawn: jogButtons,
		},
		{
			mode: 'Jogging',
			unit: 'radians',
			edited: false,
			arrange: async () => {
				await userEvent.click(screen.getByRole('radio', { name: 'Radians' }))
			},
			drawn: jogButtons,
		},
		{
			mode: 'Joint Positions',
			unit: 'degrees',
			edited: false,
			arrange: async () => {
				await switchToJointPositions()
			},
			drawn: sliders,
		},
		{
			mode: 'Joint Positions',
			unit: 'radians',
			edited: true,
			arrange: async () => {
				await switchToJointPositions()
				await userEvent.click(screen.getByRole('radio', { name: 'Radians' }))
				await userEvent.click(screen.getByRole('button', { name: 'Set fields to 0' }))
			},
			drawn: sliders,
		},
	])(
		'does not scroll horizontally in $mode in $unit, edited: $edited',
		async ({ arrange, drawn }) => {
			stageSixJoints()
			const { pane, root } = await renderInPane(Subject, { resourceName: 'test-arm' })

			await arrange()

			expect(drawn(), 'every joint drawn').toHaveLength(6)
			expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
			expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
		}
	)
})
