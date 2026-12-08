import { describe, expect, it } from 'vitest'

import type { FrameConfigEntry } from '../../Motion/frame-system-config'

import { canPlanMotion, motionServiceOptions, moveMotionServiceName } from '../move-control-mode'

function frameSystemOf(...frameNames: string[]): FrameConfigEntry[] {
	return frameNames.map((referenceFrame) => ({ frame: { referenceFrame } }))
}

describe('canPlanMotion', () => {
	it('is false when no motion service exists', () => {
		expect(canPlanMotion([], frameSystemOf('arm-1'), 'arm-1')).toBe(false)
	})

	it.each([
		{ frameSystem: 'has only other frames', entries: frameSystemOf('other-arm') },
		{ frameSystem: 'is empty', entries: [] },
	])('is false when the arm has no frame and the frame system $frameSystem', ({ entries }) => {
		expect(canPlanMotion(['builtin'], entries, 'arm-1')).toBe(false)
	})

	it('is false when the arm name appears only as the parent of another frame', () => {
		const frameSystem: FrameConfigEntry[] = [
			{ frame: { referenceFrame: 'gripper', poseInObserverFrame: { referenceFrame: 'arm-1' } } },
		]

		expect(canPlanMotion(['builtin'], frameSystem, 'arm-1')).toBe(false)
	})

	it('is false when the only entries have no reference frame', () => {
		const frameSystem: FrameConfigEntry[] = [{}, { frame: {} }]

		expect(canPlanMotion(['builtin'], frameSystem, 'arm-1')).toBe(false)
	})

	it('is true when a motion service exists and the arm has a frame', () => {
		expect(canPlanMotion(['builtin'], frameSystemOf('other-arm', 'arm-1'), 'arm-1')).toBe(true)
	})

	it('is true for a non-builtin motion service', () => {
		expect(canPlanMotion(['custom-motion'], frameSystemOf('arm-1'), 'arm-1')).toBe(true)
	})
})

describe('moveMotionServiceName', () => {
	it('is undefined when no motion service exists', () => {
		expect(moveMotionServiceName([])).toBeUndefined()
	})

	it.each([
		{ services: ['builtin'], situation: 'the only service' },
		{ services: ['custom-motion', 'builtin', 'another-motion'], situation: 'among many services' },
	])('picks builtin when it is $situation', ({ services }) => {
		expect(moveMotionServiceName(services)).toBe('builtin')
	})

	it('falls back to the first discovered service when there is no builtin', () => {
		expect(moveMotionServiceName(['custom-motion', 'another-motion'])).toBe('custom-motion')
	})
})

describe('motionServiceOptions', () => {
	it('orders builtin first and sorts the rest alphabetically from unsorted input', () => {
		expect(motionServiceOptions(['zebra-motion', 'builtin', 'apple-motion'])).toEqual([
			'builtin',
			'apple-motion',
			'zebra-motion',
		])
	})

	it('sorts alphabetically when there is no builtin', () => {
		expect(motionServiceOptions(['zebra-motion', 'apple-motion'])).toEqual([
			'apple-motion',
			'zebra-motion',
		])
	})

	it('lists builtin alone when it is the only service', () => {
		expect(motionServiceOptions(['builtin'])).toEqual(['builtin'])
	})

	it('sorts names that differ in case by letter, not by case', () => {
		expect(motionServiceOptions(['Zebra', 'banana', 'builtin', 'Apple'])).toEqual([
			'builtin',
			'Apple',
			'banana',
			'Zebra',
		])
	})

	it('returns an empty list when there are no motion services', () => {
		expect(motionServiceOptions([])).toEqual([])
	})
})
