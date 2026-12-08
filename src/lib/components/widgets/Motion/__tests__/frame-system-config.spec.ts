import { describe, expect, it } from 'vitest'

import { movableFrameNames, parentFrame, referenceFrameNames } from '../frame-system-config'

const parentFrameConfig = [
	{ frame: { referenceFrame: 'arm', poseInObserverFrame: { referenceFrame: 'base' } } },
	{ frame: { referenceFrame: 'gripper', poseInObserverFrame: { referenceFrame: 'world' } } },
	{ frame: { referenceFrame: 'orphan' } },
]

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

describe('parentFrame', () => {
	it('returns the parent frame the component is attached to', () => {
		expect(parentFrame(parentFrameConfig, 'arm')).toBe('base')
	})

	it("falls back to 'world' when the component has no configured parent", () => {
		expect(parentFrame(parentFrameConfig, 'orphan')).toBe('world')
	})

	it("falls back to 'world' when the component is not in the config", () => {
		expect(parentFrame(parentFrameConfig, 'missing')).toBe('world')
	})

	it("falls back to 'world' when the config is undefined", () => {
		expect(parentFrame(undefined, 'arm')).toBe('world')
	})

	it("falls back to 'world' when the parent reference frame is an empty string", () => {
		const emptyParent = [
			{ frame: { referenceFrame: 'arm', poseInObserverFrame: { referenceFrame: '' } } },
		]

		expect(parentFrame(emptyParent, 'arm')).toBe('world')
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
