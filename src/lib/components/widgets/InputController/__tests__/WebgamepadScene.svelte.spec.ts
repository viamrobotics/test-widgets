import { render } from '@testing-library/svelte'
import { tick } from 'svelte'
import { writable } from 'svelte/store'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { StandardGamepadEvent } from '../standard-gamepad-event'

import Subject from '../WebgamepadScene.svelte'

const connected = writable(false)

const changeHandlers = new Map<string, (event: StandardGamepadEvent) => void>()

function renderSubject() {
	const onchange = vi.fn()
	const onconnectionchange = vi.fn()
	const rendered = render(Subject, { props: { onchange, onconnectionchange } })
	return { ...rendered, onchange, onconnectionchange }
}

vi.mock('@threlte/extras', () => ({
	useGamepad: () => ({
		connected,
		on: (name: string, handler: (event: StandardGamepadEvent) => void) => {
			changeHandlers.set(name, handler)
		},
	}),
}))

describe('InputController WebgamepadScene', () => {
	beforeEach(() => {
		connected.set(true)
		changeHandlers.clear()
	})

	it('reports the gamepad connected', () => {
		const { onconnectionchange } = renderSubject()

		expect(onconnectionchange).toHaveBeenLastCalledWith(true)
	})

	it('reports the gamepad gone when the scene is taken down', () => {
		const { onconnectionchange, unmount } = renderSubject()

		unmount()

		expect(onconnectionchange).toHaveBeenLastCalledWith(false)
	})

	it('reports the gamepad gone when it is unplugged while the scene is mounted', async () => {
		const { onconnectionchange } = renderSubject()

		connected.set(false)
		await tick()

		expect(onconnectionchange).toHaveBeenLastCalledWith(false)
	})

	it('hands a gamepad change event to onchange', () => {
		const { onchange } = renderSubject()
		const event: StandardGamepadEvent = { type: 'down', target: 'clusterBottom', value: 1 }

		changeHandlers.get('change')?.(event)

		expect(onchange).toHaveBeenCalledWith(event)
	})
})
