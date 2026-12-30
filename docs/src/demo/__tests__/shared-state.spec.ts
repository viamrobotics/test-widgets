import { describe, expect, it } from 'vitest'

import { defineSharedState } from '../shared-state'

describe('demo shared state', () => {
	it('answers one state to every resource of a machine', () => {
		const sharedCounter = defineSharedState(() => ({ count: 0 }))
		const machineKey = {}

		sharedCounter(machineKey).count = 3

		expect(sharedCounter(machineKey).count).toBe(3)
	})

	it('keeps two machines apart', () => {
		const sharedCounter = defineSharedState(() => ({ count: 0 }))

		sharedCounter({}).count = 3

		expect(sharedCounter({}).count).toBe(0)
	})
})
