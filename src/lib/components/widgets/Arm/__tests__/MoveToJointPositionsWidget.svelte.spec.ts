import type { GetKinematicsResult } from '@viamrobotics/sdk'

import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { armApi, ArmClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import { expectHeldBack } from '#lib/components/__tests__/fixtures/expect-held-back.js'
import {
	mutationCall,
	mutationCalls,
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../MoveToJointPositionsWidget.svelte'
import { kinematics } from './fixtures/kinematics-data'

function jointPositions(values: number[]) {
	return new armApi.JointPositions({ values })
}

function stageKinematics(result: GetKinematicsResult) {
	stageQuery(ArmClient, 'getKinematics', { data: result })
}

function renderSubject() {
	render(InWidgetsProvider, {
		props: { component: Subject, props: { partID: 'test-part', resourceName: 'test-arm' } },
	})
}

function stageFailedRead(lastRead: number[]) {
	stageQuery(ArmClient, 'getJointPositions', {
		data: jointPositions(lastRead),
		error: new Error('arm offline'),
	})
}

function switchToJointPositions() {
	return userEvent.click(screen.getByRole('radio', { name: 'Joint Positions' }))
}

async function sendMove() {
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

function stageSixJoints() {
	stageQuery(ArmClient, 'getJointPositions', {
		data: jointPositions([0, 60, -179.9, 10, 90, -0.5]),
	})

	stageKinematics(kinematics(Array.from({ length: 6 }, () => ({ min: -180, max: 180 }))))
	stageQuery(ArmClient, 'isMoving', { data: false })
}

function jogButtons() {
	return screen.getAllByRole('button', { name: /^\+5°, Joint \d/u })
}

function sliders() {
	return screen.getAllByRole('slider')
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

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
		it('sends the typed positions through the moveToJointPositions mutation', async () => {
			await sendMove()

			expect(mutationCall('moveToJointPositions').args).toEqual([[45, 10]])
		})

		it('lists no error once the move succeeds', async () => {
			await sendMove()

			await mutationCall('moveToJointPositions').resolve()

			expect(screen.queryByRole('button', { name: /error, show details/iu })).toBeNull()
		})

		it('lists the error when the move fails', async () => {
			await sendMove()

			await mutationCall('moveToJointPositions').reject(new Error('arm offline'))

			expect(
				screen.getByRole('button', { name: 'MoveToJointPositions: 1 error, show details' })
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

	describe('after a position read fails', () => {
		it('holds Move arm back and sends nothing', async () => {
			stageFailedRead([0, 10])
			renderSubject()
			await switchToJointPositions()
			const moveArm = screen.getByRole('button', { name: 'Move arm' })

			await userEvent.click(moveArm)

			expectHeldBack(moveArm, "Can't read the arm's position.")
			expect(mutationCalls()).toEqual([])
		})

		it('holds every jog button back', () => {
			stageFailedRead([0, 10])
			renderSubject()

			expect(jogButtons()).toHaveLength(2)
			for (const button of jogButtons()) {
				expect(button, button.getAttribute('aria-label') ?? '').toHaveAccessibleDescription(
					"Can't read the arm's position."
				)
			}
		})

		it('fails a jog that was queued before the read failed, and sends nothing', async () => {
			stageQuery(ArmClient, 'getJointPositions', { data: jointPositions([0, 10]) })
			renderSubject()
			await userEvent.click(screen.getByRole('button', { name: '+5°, Joint 0' }))

			stageFailedRead([0, 10])

			expect(await screen.findByText('Move of joint 0 to 5.00° failed')).toBeInTheDocument()
			expect(mutationCalls()).toEqual([])
		})
	})

	it('lists the error when the joint positions fail to load', () => {
		stageQuery(ArmClient, 'getJointPositions', { error: new Error('arm offline') })
		renderSubject()

		expect(
			screen.getByRole('button', { name: 'MoveToJointPositions: 1 error, show details' })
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
	it.each([
		{
			mode: 'Jogging',
			unit: 'degrees',
			edited: false,
			drawn: jogButtons,
			arrange: async () => {},
		},
		{
			mode: 'Jogging',
			unit: 'radians',
			edited: false,
			drawn: jogButtons,
			arrange: async () => {
				await userEvent.click(screen.getByRole('radio', { name: 'Radians' }))
			},
		},
		{
			mode: 'Joint Positions',
			unit: 'degrees',
			edited: false,
			drawn: sliders,
			arrange: async () => {
				await switchToJointPositions()
			},
		},
		{
			mode: 'Joint Positions',
			unit: 'radians',
			edited: true,
			drawn: sliders,
			arrange: async () => {
				await switchToJointPositions()
				await userEvent.click(screen.getByRole('radio', { name: 'Radians' }))
				await userEvent.click(screen.getByRole('button', { name: 'Set fields to 0' }))
			},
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

describe('Arm move-to-joint-positions editor layout', () => {
	it.each([320, 600])('ends Move arm where the sliders end at %i px', async (width) => {
		stageSixJoints()
		await renderInPane(Subject, { resourceName: 'test-arm', width })

		await switchToJointPositions()

		// The reset button keeps its box while hidden, 4 px past the slider it belongs to.
		const reset = screen.getByLabelText(/^Reset joint 0 to/u)
		const move = screen.getByRole('button', { name: /move arm/iu })
		expect(move.getBoundingClientRect().right).toBeCloseTo(
			reset.getBoundingClientRect().left - 4,
			0
		)
	})

	it('writes a failed move beside Move arm, so it takes no row of its own', async () => {
		stageSixJoints()
		await renderInPane(Subject, { resourceName: 'test-arm', width: 302 })
		await switchToJointPositions()

		const line = screen.getByTestId('status-line').getBoundingClientRect()
		const move = screen.getByRole('button', { name: /move arm/iu }).getBoundingClientRect()

		expect(line.top).toBeGreaterThanOrEqual(move.top)
		expect(line.bottom).toBeLessThanOrEqual(move.bottom)
	})
})
