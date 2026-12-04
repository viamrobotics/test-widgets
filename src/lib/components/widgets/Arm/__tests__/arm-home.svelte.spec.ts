import { flushSync } from 'svelte'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { type ArmHome, createArmHome } from '../arm-home.svelte'

const disposers: (() => void)[] = []

const createHome = (partID: string, resourceName: string): ArmHome => {
	let home: ArmHome | undefined
	disposers.push(
		$effect.root(() => {
			home = createArmHome(() => ({ partID, resourceName }))
		})
	)
	if (!home) throw new Error('createArmHome returned nothing')
	return home
}

beforeEach(() => {
	localStorage.clear()
})

afterEach(() => {
	for (const dispose of disposers.splice(0)) dispose()
	localStorage.clear()
})

describe('createArmHome', () => {
	it('is undefined until saved', () => {
		const home = createHome('part-1', 'arm-1')
		expect(home.jointDegrees).toBeUndefined()
	})

	it('never writes storage on read', () => {
		const home = createHome('part-1', 'arm-1')
		expect(home.jointDegrees, 'the read').toBeUndefined()
		expect(localStorage.length, 'stored keys after the read').toBe(0)
	})

	it('reads back after save', () => {
		const home = createHome('part-1', 'arm-1')
		home.save([0, 45, -90])
		expect(home.jointDegrees).toEqual([0, 45, -90])
	})

	it('stores the home as JSON under part-1/arm-1/arm-home', () => {
		createHome('part-1', 'arm-1').save([0, 45, -90])
		expect(localStorage.getItem('part-1/arm-1/arm-home')).toBe('[0,45,-90]')
	})

	it('overwrites the earlier home when saved again', () => {
		const home = createHome('part-1', 'arm-1')
		home.save([1, 2])
		home.save([3, 4, 5])
		expect(home.jointDegrees).toEqual([3, 4, 5])
	})

	it('keeps the saved home when the saved array is changed afterward', () => {
		const home = createHome('part-1', 'arm-1')
		const saved = [1, 2, 3]
		home.save(saved)
		saved[0] = 99
		expect(home.jointDegrees).toEqual([1, 2, 3])
	})

	it('is keyed per part and per arm', () => {
		createHome('part-1', 'arm-1').save([1, 2])
		expect(createHome('part-1', 'arm-1').jointDegrees).toEqual([1, 2])
		expect(createHome('part-2', 'arm-1').jointDegrees).toBeUndefined()
		expect(createHome('part-1', 'arm-2').jointDegrees).toBeUndefined()
	})

	it('reads the stored home again when the key changes to another arm', () => {
		localStorage.setItem('part-1/arm-1/arm-home', '[1,2]')
		localStorage.setItem('part-1/arm-2/arm-home', '[3,4]')
		let resourceName = $state('arm-1')
		let home: ArmHome | undefined
		disposers.push(
			$effect.root(() => {
				home = createArmHome(() => ({ partID: 'part-1', resourceName }))
			})
		)
		if (!home) throw new Error('createArmHome returned nothing')

		resourceName = 'arm-2'
		flushSync()

		expect(home.jointDegrees).toEqual([3, 4])
	})

	it.each(['not json', '{"a":1}', '[]', '[1,"x"]', '[1,null]', 'null'])(
		'ignores the malformed stored value %s',
		(stored) => {
			localStorage.setItem('part-1/arm-1/arm-home', stored)
			expect(createHome('part-1', 'arm-1').jointDegrees).toBeUndefined()
		}
	)
})
