import { flushSync } from 'svelte'
import { beforeEach, describe, expect, it, onTestFinished } from 'vitest'

import { useBoardNameList } from '../board-name-list.svelte'

const PINS_KEY = 'board-controls/test-part/test-board/pins'

function mountList(
	options: { partID?: string; resourceName?: string; seed?: string[] } = {}
): ReturnType<typeof useBoardNameList> {
	const { partID = 'test-part', resourceName = 'test-board', seed } = options
	const created: ReturnType<typeof useBoardNameList>[] = []
	const destroy = $effect.root(() => {
		created.push(
			useBoardNameList(
				() => partID,
				() => resourceName,
				'pins',
				seed === undefined ? undefined : () => seed
			)
		)
	})

	onTestFinished(destroy)
	flushSync()
	const [list] = created
	if (list === undefined) throw new Error('The list was never created')
	return list
}

function storedNames(key: string) {
	return JSON.parse(localStorage.getItem(key) ?? '[]')
}

describe('useBoardNameList', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('starts empty when nothing is stored and no seed is given', () => {
		const list = mountList()

		expect(list.names).toEqual([])
	})

	it('adds the trimmed name, returns true, and saves it for this board', () => {
		const list = mountList()

		const isAdded = list.add('  11  ')
		flushSync()

		expect(isAdded, 'add returned').toBe(true)
		expect(list.names, 'listed names').toEqual(['11'])
		expect(storedNames(PINS_KEY), 'saved names').toEqual(['11'])
	})

	it.each([
		{ case: 'a blank name', draft: '   ' },
		{ case: 'an empty name', draft: '' },
		{ case: 'a listed name', draft: '11' },
		{ case: 'a listed name with spaces around it', draft: ' 11 ' },
	])('adds nothing and returns false for $case', ({ draft }) => {
		const list = mountList({ seed: ['11'] })

		const isAdded = list.add(draft)
		flushSync()

		expect(isAdded, 'add returned').toBe(false)
		expect(list.names, 'listed names').toEqual(['11'])
	})

	it('keeps the order names were added in', () => {
		const list = mountList()

		list.add('12')
		list.add('11')
		flushSync()

		expect(list.names).toEqual(['12', '11'])
	})

	it('drops the removed name and saves the rest', () => {
		const list = mountList()
		list.add('11')
		list.add('12')

		list.remove('11')
		flushSync()

		expect(list.names, 'listed names').toEqual(['12'])
		expect(storedNames(PINS_KEY), 'saved names').toEqual(['12'])
	})

	it('lists the names saved for this board before it adds any', () => {
		localStorage.setItem(PINS_KEY, JSON.stringify(['7', '8']))

		const list = mountList()

		expect(list.names).toEqual(['7', '8'])
	})

	it('fills the list from the seed when nothing is stored', () => {
		const list = mountList({ seed: ['a1', 'a2'] })

		expect(list.names).toEqual(['a1', 'a2'])
	})

	it('lets the saved names win over the seed', () => {
		localStorage.setItem(PINS_KEY, JSON.stringify(['saved']))

		const list = mountList({ seed: ['a1'] })

		expect(list.names).toEqual(['saved'])
	})

	it('keeps each board its own list', () => {
		const first = mountList({ resourceName: 'board-1' })
		const second = mountList({ resourceName: 'board-2' })

		first.add('11')
		flushSync()

		expect(first.names, 'board-1 names').toEqual(['11'])
		expect(second.names, 'board-2 names').toEqual([])
	})
})
