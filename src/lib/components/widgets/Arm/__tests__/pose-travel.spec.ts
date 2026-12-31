import type { Pose } from '@viamrobotics/sdk'

import { describe, expect, it } from 'vitest'

import { describePoseTravel } from '../pose-travel'

const gripperDown: Pose = { x: 500, y: -300, z: 700, oX: 0, oY: 0, oZ: -1, theta: 0 }

describe('describePoseTravel', () => {
	it.each<{ change: string; to: Partial<Pose>; text: string }>([
		{ change: 'nothing', to: {}, text: 'Moves 0 mm' },
		{ change: 'one axis', to: { z: 600 }, text: 'Moves 100 mm' },
		{ change: 'every position axis', to: { x: 0, y: 0, z: 0 }, text: 'Moves 911 mm' },
		{ change: 'a fraction of a millimeter', to: { z: 700.4 }, text: 'Moves 0.4 mm' },
		{ change: 'just under 10 mm', to: { z: 709.96 }, text: 'Moves 10 mm' },
		{ change: 'only theta', to: { theta: 90 }, text: 'Moves 0 mm, turns 90°' },
		{ change: 'theta past half a turn', to: { theta: 270 }, text: 'Moves 0 mm, turns 90°' },
		{ change: 'a turn too small to draw', to: { theta: 0.04 }, text: 'Moves 0 mm' },
	])('reads "$text" for a change to $change', ({ to, text }) => {
		expect(describePoseTravel(gripperDown, { ...gripperDown, ...to })).toBe(text)
	})

	it('counts an orientation of all zeros as pointing up, as rdk does', () => {
		const zero: Pose = { x: 0, y: 0, z: 0, oX: 0, oY: 0, oZ: 0, theta: 0 }

		expect(describePoseTravel(gripperDown, zero)).toBe('Moves 911 mm, turns 180°')
	})
})
