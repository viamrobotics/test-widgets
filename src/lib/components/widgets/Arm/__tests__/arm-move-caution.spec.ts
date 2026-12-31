import { describe, expect, it } from 'vitest'

import { armMoveCaution } from '../arm-move-caution'

describe('armMoveCaution', () => {
	it.each([
		{ name: 'a joint could turn past 90°', changes: [10, -91], isCautious: true },
		{ name: 'every joint stays within 90°', changes: [90, -90], isCautious: false },
	])('is given only when a turn is wide: $name', ({ changes, isCautious }) => {
		const caution = armMoveCaution({
			isReachable: true,
			jointChanges: changes.map((change) => ({ motion: 'rotational', change })),
		})

		expect(caution !== undefined).toBe(isCautious)
	})

	it('does not count a long slide in mm as a wide swing', () => {
		const caution = armMoveCaution({
			isReachable: true,
			jointChanges: [{ motion: 'translational', change: 900 }],
		})

		expect(caution).toBeUndefined()
	})
})
