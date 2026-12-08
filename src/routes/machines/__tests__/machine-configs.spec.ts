import { beforeEach, describe, expect, it } from 'vitest'

import { createMachineConfigs } from '../machine-configs.svelte'

const KEY = 'test-widgets:machines'

const env = { e1: cfg('e1'), e2: cfg('e2') }

function cfg(partId: string) {
	return { host: 'h', partId, signalingAddress: 's' }
}

function readStorage() {
	return JSON.parse(localStorage.getItem(KEY) ?? '{}')
}

describe('createMachineConfigs', () => {
	beforeEach(() => {
		localStorage.removeItem(KEY)
	})

	it('lists env machines first, then stored', () => {
		localStorage.setItem(KEY, JSON.stringify({ s1: cfg('s1') }))
		const configs = createMachineConfigs(env)
		expect(configs.current.map((c) => c.name)).toEqual(['e1', 'e2', 's1'])
	})

	it('persists added machines to localStorage', () => {
		const configs = createMachineConfigs({})
		configs.add([{ name: 'a', ...cfg('a') }])
		expect(configs.current.map((c) => c.name)).toEqual(['a'])
		expect(readStorage()).toEqual({ a: cfg('a') })
	})

	it('replaces by name', () => {
		const configs = createMachineConfigs({})
		configs.add([{ name: 'a', ...cfg('old') }])
		configs.add([{ name: 'a', ...cfg('new') }])
		expect(configs.current).toEqual([{ name: 'a', ...cfg('new') }])
	})

	it('ignores adds that match env names', () => {
		const configs = createMachineConfigs(env)
		configs.add([{ name: 'e1', ...cfg('other') }])
		expect(configs.current).toHaveLength(2)
		expect(configs.current[0]?.partId).toBe('e1')
		expect(readStorage()).toEqual({})
	})

	it('removes a stored machine', () => {
		const configs = createMachineConfigs(env)
		configs.add([{ name: 'a', ...cfg('a') }])
		configs.remove('a')
		expect(configs.current.map((c) => c.name)).toEqual(['e1', 'e2'])
		expect(readStorage()).toEqual({})
	})

	it('ignores a remove of an env name', () => {
		const configs = createMachineConfigs(env)
		configs.remove('e1')
		expect(configs.current.map((c) => c.name)).toEqual(['e1', 'e2'])
	})

	it('writes nothing when removing an unknown name', () => {
		const stored = JSON.stringify({ s1: cfg('s1') })
		localStorage.setItem(KEY, stored)
		const configs = createMachineConfigs({})
		configs.remove('zzz')
		expect(localStorage.getItem(KEY)).toBe(stored)
	})

	it('reports env names', () => {
		const configs = createMachineConfigs(env)
		expect(configs.isEnvConfig('e1')).toBe(true)
		expect(configs.isEnvConfig('zzz')).toBe(false)
	})

	it('filters invalid stored entries', () => {
		localStorage.setItem(KEY, JSON.stringify({ bad: { host: 1 }, good: cfg('g') }))
		const configs = createMachineConfigs({})
		expect(configs.current.map((c) => c.name)).toEqual(['good'])
	})

	it.each([
		['null', 'null'],
		['an array', '[]'],
		['a number', '3'],
		['invalid JSON', '{nope'],
	])('treats %s in storage as an empty list', (_label, text) => {
		localStorage.setItem(KEY, text)
		const configs = createMachineConfigs(env)
		expect(configs.current.map((c) => c.name)).toEqual(['e1', 'e2'])
	})
})
