import { describe, expect, it } from 'vitest'

import { movableFrameNames, referenceFrameNames } from '../frame-system-config'

describe('movableFrameNames', () => {
	it('returns an empty list when the config is undefined', () => {
		expect(movableFrameNames(undefined)).toEqual([])
	})

	it('extracts reference frame names sorted alphabetically', () => {
		const config = [
			{ frame: { referenceFrame: 'gripper' } },
			{ frame: { referenceFrame: 'arm' } },
			{ frame: { referenceFrame: 'gantry' } },
		]

		expect(movableFrameNames(config)).toEqual(['arm', 'gantry', 'gripper'])
	})

	it('drops entries with no frame or an empty reference frame', () => {
		const config = [{ frame: { referenceFrame: 'arm' } }, { frame: { referenceFrame: '' } }, {}]

		expect(movableFrameNames(config)).toEqual(['arm'])
	})

	it('returns an empty list when the config is an empty array', () => {
		expect(movableFrameNames([])).toEqual([])
	})

	it('keeps a frame name that appears twice', () => {
		const config = [{ frame: { referenceFrame: 'arm' } }, { frame: { referenceFrame: 'arm' } }]

		expect(movableFrameNames(config)).toEqual(['arm', 'arm'])
	})

	it('orders names by locale comparison, not by character code', () => {
		const config = [
			{ frame: { referenceFrame: 'Zed' } },
			{ frame: { referenceFrame: 'alpha' } },
			{ frame: { referenceFrame: 'Beta' } },
		]

		expect(movableFrameNames(config)).toEqual(['alpha', 'Beta', 'Zed'])
	})
})

describe('referenceFrameNames', () => {
	it("returns just 'world' when the config is undefined", () => {
		expect(referenceFrameNames(undefined)).toEqual(['world'])
	})

	it("lists 'world' first, then the configured frames alphabetically", () => {
		const config = [{ frame: { referenceFrame: 'gripper' } }, { frame: { referenceFrame: 'arm' } }]

		expect(referenceFrameNames(config)).toEqual(['world', 'arm', 'gripper'])
	})

	it("does not duplicate 'world' when it is already a configured frame", () => {
		const config = [{ frame: { referenceFrame: 'world' } }, { frame: { referenceFrame: 'arm' } }]

		expect(referenceFrameNames(config)).toEqual(['world', 'arm'])
	})
})
