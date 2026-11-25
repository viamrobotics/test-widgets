import { Constraints, LinearConstraint, type MotionClient, WorldState } from '@viamrobotics/sdk'
import { describe, expect, it } from 'vitest'

import {
	executeCommand,
	joinTrajectories,
	parsePlanResult,
	planCommand,
	PlanCommandError,
	type TrajectoryStep,
} from '../builtin-plan-command'

const moveArgs: Parameters<MotionClient['move']> = [
	{ referenceFrame: 'world', pose: { x: 1, y: 2, z: 3, oX: 0, oY: 0, oZ: 1, theta: 90 } },
	'arm-1',
	undefined,
	new Constraints({ linearConstraint: [new LinearConstraint()] }),
	{ timeout: 5 },
]

const nonFiniteMoveArgs: Parameters<MotionClient['move']> = [
	{ referenceFrame: 'world', pose: { x: Number.NaN, y: 0, z: 0, oX: 0, oY: 0, oZ: 1, theta: 0 } },
	'arm-1',
	undefined,
	undefined,
	{ timeout: 5 },
]

const requestOf = (command: ReturnType<typeof planCommand>): Record<string, unknown> => {
	const { plan } = command
	if (typeof plan !== 'string') throw new Error('plan verb is not a string')
	return JSON.parse(plan)
}

describe('planCommand', () => {
	it('serializes the move into the plan verb with protojson names', () => {
		const request = requestOf(planCommand(moveArgs, undefined))
		expect(request).toEqual({
			componentName: 'arm-1',
			destination: {
				referenceFrame: 'world',
				pose: { x: 1, y: 2, z: 3, oX: 0, oY: 0, oZ: 1, theta: 90 },
			},
			constraints: { linearConstraint: [{}] },
			extra: { timeout: 5 },
		})
	})

	it('leaves start_state out when none is given', () => {
		expect(requestOf(planCommand(moveArgs, undefined)).extra).not.toHaveProperty('start_state')
	})

	it('carries start_state next to the move own extra when one is given', () => {
		const request = requestOf(planCommand(moveArgs, { 'arm-1': [0.1, 0.2] }))
		expect(request.extra).toEqual({
			start_state: { configuration: { 'arm-1': [0.1, 0.2] } },
			timeout: 5,
		})
	})

	it('serializes the world state and the constraints', () => {
		const args: Parameters<MotionClient['move']> = [
			moveArgs[0],
			'arm-1',
			new WorldState({ obstacles: [{ referenceFrame: 'world', geometries: [] }] }),
			moveArgs[3],
			undefined,
		]
		const request = requestOf(planCommand(args, undefined))
		expect([request.worldState, request.constraints]).toEqual([
			{ obstacles: [{ referenceFrame: 'world' }] },
			{ linearConstraint: [{}] },
		])
	})

	it('refuses a non-finite pose', () => {
		expect(() => planCommand(nonFiniteMoveArgs, undefined)).toThrow(
			expect.objectContaining({
				name: 'PlanCommandError',
				message: 'The move target is not a finite pose.',
			})
		)
	})
})

describe('executeCommand', () => {
	it('runs the trajectory with the default start check', () => {
		expect(executeCommand([{ 'arm-1': [0, 1] }])).toEqual({
			execute: [{ 'arm-1': [0, 1] }],
			executeCheckStart: 0,
		})
	})

	it('does not alias the input steps', () => {
		const steps: TrajectoryStep[] = [{ 'arm-1': [0, 1] }]
		const command = executeCommand(steps)
		steps[0]['arm-1'] = [9]
		expect(command.execute).toEqual([{ 'arm-1': [0, 1] }])
	})
})

describe('parsePlanResult', () => {
	it('reads a trajectory', () => {
		const trajectory = [{ 'arm-1': [0, 1] }, { 'arm-1': [0.5, 1] }]
		expect(parsePlanResult({ plan: trajectory })).toEqual({ trajectory })
	})

	it.each([
		['a non-object reply', 'nope', 'Motion service returned an unexpected plan response.'],
		['a missing plan', {}, 'Motion service returned no trajectory for this move.'],
		['a null plan', { plan: null }, 'Motion service returned no trajectory for this move.'],
		[
			'a plan that is not a list',
			{ plan: 'x' },
			'Motion service returned a trajectory that is not a list of steps.',
		],
		['an empty plan', { plan: [] }, 'Motion service returned an empty trajectory.'],
		[
			'the older joint-value format',
			{ plan: [{ 'arm-1': [{ Value: 1 }] }] },
			'Motion service returned a trajectory using an older joint-value format. The machine may be running an older version of RDK.',
		],
		[
			'a non-finite joint value',
			{ plan: [{ 'arm-1': [Number.NaN] }] },
			'Motion service returned a non-finite joint value for component "arm-1".',
		],
	])('throws PlanCommandError for %s', (_label, reply, message) => {
		expect(() => parsePlanResult(reply)).toThrow(
			expect.objectContaining({ name: 'PlanCommandError', message })
		)
	})

	it.each([
		[{ plan: [{}] }, 'Motion service returned a trajectory step naming no components.'],
		[{ plan: [[1, 2]] }, 'Motion service returned a trajectory step with unnamed joint values.'],
		[{ plan: [null] }, 'Motion service returned a null trajectory step.'],
		[
			{ plan: [{ 'arm-1': 1 }] },
			'Motion service returned a non-list joint value for component "arm-1".',
		],
		[
			{ plan: [{ 'arm-1': [null] }] },
			'Motion service returned a null joint value for component "arm-1".',
		],
		[
			{ plan: [{ 'arm-1': ['1'] }] },
			'Motion service returned a non-numeric joint value for component "arm-1".',
		],
	])('says how %j is malformed', (reply, message) => {
		expect(() => parsePlanResult(reply)).toThrow(message)
	})

	it('names the malformed second step when the first is fine', () => {
		expect(() => parsePlanResult({ plan: [{ 'arm-1': [0, 1] }, { 'arm-1': ['x'] }] })).toThrow(
			'Motion service returned a non-numeric joint value for component "arm-1".'
		)
	})
})

describe('joinTrajectories', () => {
	it('returns one trajectory unchanged', () => {
		const trajectory = [{ 'arm-1': [0, 1] }, { 'arm-1': [2, 3] }]
		const joined = joinTrajectories([trajectory])
		expect(joined).toEqual([{ 'arm-1': [0, 1] }, { 'arm-1': [2, 3] }])
	})

	it('leaves the input intact when the result is mutated', () => {
		const trajectory = [{ 'arm-1': [0, 1] }]
		const joined = joinTrajectories([trajectory])
		joined[0]['arm-1'].push(99)
		expect(trajectory).toEqual([{ 'arm-1': [0, 1] }])
	})

	it.each([
		{
			count: 2,
			trajectories: [
				[{ 'arm-1': [0] }, { 'arm-1': [1] }],
				[{ 'arm-1': [1] }, { 'arm-1': [2] }],
			],
			joined: [{ 'arm-1': [0] }, { 'arm-1': [1] }, { 'arm-1': [2] }],
		},
		{
			count: 3,
			trajectories: [
				[{ 'arm-1': [0] }, { 'arm-1': [1] }],
				[{ 'arm-1': [1] }, { 'arm-1': [2] }],
				[{ 'arm-1': [2] }, { 'arm-1': [3] }],
			],
			joined: [{ 'arm-1': [0] }, { 'arm-1': [1] }, { 'arm-1': [2] }, { 'arm-1': [3] }],
		},
	])(
		'drops the first step of each later trajectory when joining $count',
		({ trajectories, joined }) => {
			expect(joinTrajectories(trajectories)).toEqual(joined)
		}
	)

	it('throws PlanCommandError for an empty list', () => {
		expect(() => joinTrajectories([])).toThrow(PlanCommandError)
	})
})
