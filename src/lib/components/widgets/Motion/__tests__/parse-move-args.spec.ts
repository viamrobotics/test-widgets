import { Constraints, type Pose, WorldState } from '@viamrobotics/sdk'
import { describe, expect, it } from 'vitest'

import {
	type MoveInput,
	parseConstraints,
	parseMoveArgs,
	parseWorldState,
} from '../parse-move-args'

const pose: Pose = { x: 1, y: 2, z: 3, oX: 0, oY: 0, oZ: 1, theta: 90 }

const WORLD_STATE_MESSAGE = /^cannot decode viam\.common\.v1\.WorldState from JSON/u
const CONSTRAINTS_MESSAGE = /^cannot decode viam\.service\.motion\.v1\.Constraints from JSON/u

const baseInput: MoveInput = {
	referenceFrame: 'world',
	pose,
	worldStateJson: '',
	constraintsJson: '',
}

describe('parseMoveArgs', () => {
	it('passes the destination pose and reference frame through unchanged', () => {
		const [destination, frameName] = parseMoveArgs('my-arm', baseInput)

		expect(frameName).toBe('my-arm')
		expect(destination).toEqual({ referenceFrame: 'world', pose })
	})

	it('omits world state and constraints when their JSON is empty or whitespace', () => {
		const args = parseMoveArgs('my-arm', {
			...baseInput,
			worldStateJson: '   ',
			constraintsJson: '\n',
		})

		expect(args[2]).toBeUndefined()
		expect(args[3]).toBeUndefined()
	})

	it('parses valid world state JSON into a WorldState message', () => {
		const args = parseMoveArgs('my-arm', {
			...baseInput,
			worldStateJson: '{"obstacles": [{"referenceFrame": "table"}]}',
		})

		expect(args[2]).toBeInstanceOf(WorldState)
		expect(args[2]?.obstacles[0]?.referenceFrame).toBe('table')
	})

	it('parses valid constraints JSON into a Constraints message', () => {
		const args = parseMoveArgs('my-arm', {
			...baseInput,
			constraintsJson: '{"orientationConstraint": [{"orientationToleranceDegs": 5}]}',
		})

		const constraints = args[3]
		expect(constraints).toBeInstanceOf(Constraints)
		expect(constraints?.orientationConstraint[0]?.orientationToleranceDegs).toBe(5)
	})

	it('parses JSON padded with whitespace', () => {
		const args = parseMoveArgs('my-arm', {
			...baseInput,
			constraintsJson: '  \n{"orientationConstraint": [{"orientationToleranceDegs": 5}]}\n ',
		})

		expect(args[3]?.orientationConstraint[0]?.orientationToleranceDegs).toBe(5)
	})

	it.each([
		['worldStateJson', WORLD_STATE_MESSAGE],
		['constraintsJson', CONSTRAINTS_MESSAGE],
	])('throws the parser message when %s is invalid', (field, message) => {
		expect(() => parseMoveArgs('my-arm', { ...baseInput, [field]: 'not json' })).toThrow(message)
	})
})

describe('parseWorldState', () => {
	it('omits a blank input', () => {
		expect(parseWorldState('  ')).toBeUndefined()
	})

	it('parses an obstacle', () => {
		expect(
			parseWorldState('{"obstacles": [{"referenceFrame": "table"}]}')?.obstacles[0]?.referenceFrame
		).toBe('table')
	})

	it('throws on invalid JSON', () => {
		expect(() => parseWorldState('not json')).toThrow(WORLD_STATE_MESSAGE)
	})
})

describe('parseConstraints', () => {
	it('omits a blank input', () => {
		expect(parseConstraints('\n')).toBeUndefined()
	})

	it('parses an orientation constraint', () => {
		expect(
			parseConstraints('{"orientationConstraint": [{"orientationToleranceDegs": 5}]}')
				?.orientationConstraint[0]?.orientationToleranceDegs
		).toBe(5)
	})

	it('throws on invalid JSON', () => {
		expect(() => parseConstraints('not json')).toThrow(CONSTRAINTS_MESSAGE)
	})
})
