import { describe, expect, it } from 'vitest'

import { parsePastedPose } from '../parse-pasted-pose'

const pose = { x: 1, y: 2, z: 3, oX: 0, oY: 0, oZ: 1, theta: 45 }

describe('parsePastedPose', () => {
	it('parses a valid pose object', () => {
		expect(parsePastedPose(JSON.stringify(pose))).toEqual(pose)
	})

	it('ignores extra fields, returning only the pose keys', () => {
		expect(parsePastedPose(JSON.stringify({ ...pose, extra: 'nope' }))).toEqual(pose)
	})

	it.each(Object.keys(pose))('returns undefined when %s is missing', (missing) => {
		const withoutKey = Object.fromEntries(Object.entries(pose).filter(([key]) => key !== missing))

		expect(parsePastedPose(JSON.stringify(withoutKey))).toBeUndefined()
	})

	it('returns undefined when a pose field is not a number', () => {
		expect(parsePastedPose(JSON.stringify({ ...pose, x: '1' }))).toBeUndefined()
	})

	it('returns undefined when a pose field is infinite', () => {
		const overflowing = '{"x":1e999,"y":2,"z":3,"oX":0,"oY":0,"oZ":1,"theta":45}'

		expect(parsePastedPose(overflowing)).toBeUndefined()
	})

	it('returns undefined for invalid JSON', () => {
		expect(parsePastedPose('not json')).toBeUndefined()
	})

	it.each(['42', 'null', '[1,2,3,0,0,1,45]', '"x"'])(
		'returns undefined for the non-object JSON %s',
		(text) => {
			expect(parsePastedPose(text)).toBeUndefined()
		}
	)

	it('returns undefined when a pose field is null', () => {
		expect(parsePastedPose(JSON.stringify({ ...pose, x: null }))).toBeUndefined()
	})

	it('returns undefined for an empty string', () => {
		expect(parsePastedPose('')).toBeUndefined()
	})

	it('returns undefined for a pose nested under another key', () => {
		expect(parsePastedPose(JSON.stringify({ pose }))).toBeUndefined()
	})
})
