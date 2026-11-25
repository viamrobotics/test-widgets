import { flushSync } from 'svelte'
import { afterEach, describe, expect, it } from 'vitest'

import { createStartGate, type StartGate } from '../start-gate.svelte'

const KEY = 'start-gate-spec/wait'
const OTHER_KEY = 'start-gate-spec/other-wait'

const mountGate = (key: () => string) => {
	let gate: StartGate | undefined
	const destroy = $effect.root(() => {
		gate = createStartGate(key, true)
	})
	if (gate === undefined) throw new Error('the gate did not mount')
	return { gate, destroy }
}

const readIsRunning = (gate: StartGate) => {
	let isRunning: boolean | undefined
	const destroy = $effect.root(() => {
		$effect(() => {
			isRunning = gate.isRunning
		})
	})
	flushSync()
	return { isRunning, destroy }
}

const settle = async () => {
	await Promise.resolve()
	await Promise.resolve()
	flushSync()
}

afterEach(() => {
	localStorage.clear()
})

describe('createStartGate', () => {
	it('waits when the saved choice is to wait', () => {
		localStorage.setItem(KEY, 'true')

		const { gate, destroy } = mountGate(() => KEY)

		expect(gate.isRunning).toBe(false)
		destroy()
	})

	it('stays started after every reader unmounts and a new one reads it', async () => {
		localStorage.setItem(KEY, 'true')
		const { gate, destroy } = mountGate(() => KEY)
		const splash = readIsRunning(gate)
		gate.start()
		flushSync()

		splash.destroy()
		await settle()
		const cloud = readIsRunning(gate)

		expect(cloud.isRunning, 'the splash unmounting must not undo Start').toBe(true)
		cloud.destroy()
		destroy()
	})

	it('stays started when the key source refreshes to an equal key', () => {
		localStorage.setItem(KEY, 'true')
		let machine = $state.raw({ key: KEY })
		const { gate, destroy } = mountGate(() => machine.key)
		const reader = readIsRunning(gate)
		gate.start()
		flushSync()

		machine = { key: KEY }
		flushSync()

		expect(gate.isRunning, 'a poll that returns the same key must not undo Start').toBe(true)
		reader.destroy()
		destroy()
	})

	it('saves a checked Start automatically and starts', () => {
		localStorage.setItem(KEY, 'true')
		const { gate, destroy } = mountGate(() => KEY)

		gate.startsAutomatically = true
		flushSync()

		expect([gate.isRunning, localStorage.getItem(KEY)]).toEqual([true, 'false'])
		destroy()
	})

	it('saves an unchecked Start automatically and stops', () => {
		localStorage.setItem(KEY, 'false')
		const { gate, destroy } = mountGate(() => KEY)

		gate.startsAutomatically = false
		flushSync()

		expect([gate.isRunning, localStorage.getItem(KEY)]).toEqual([false, 'true'])
		destroy()
	})

	it('seeds again from the new key when the key changes', () => {
		localStorage.setItem(KEY, 'true')
		localStorage.setItem(OTHER_KEY, 'false')
		let key = $state(KEY)
		const { gate, destroy } = mountGate(() => key)

		key = OTHER_KEY
		flushSync()

		expect(gate.isRunning).toBe(true)
		destroy()
	})
})
