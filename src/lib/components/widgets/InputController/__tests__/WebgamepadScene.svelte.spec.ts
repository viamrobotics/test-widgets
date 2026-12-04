import { render } from '@testing-library/svelte'
import { tick } from 'svelte'
import { writable } from 'svelte/store'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { StandardGamepadEvent } from '../standard-gamepad-event'

import Subject from '../WebgamepadScene.svelte'

const connected = writable(false)
const changeHandlers = new Map<string, (event: StandardGamepadEvent) => void>()

vi.mock('@threlte/extras', () => ({
	useGamepad: () => ({
		on: (name: string, handler: (event: StandardGamepadEvent) => void) => {
			changeHandlers.set(name, handler)
		},
		connected,
	}),
}))

const renderSubject = () => {
	const onChange = vi.fn()
	const onConnectionChange = vi.fn()
	const rendered = render(Subject, { props: { onChange, onConnectionChange } })
	return { ...rendered, onChange, onConnectionChange }
}

describe('InputController WebgamepadScene', () => {
	beforeEach(() => {
		connected.set(true)
		changeHandlers.clear()
	})

	it('reports the gamepad connected', () => {
		const { onConnectionChange } = renderSubject()

		expect(onConnectionChange).toHaveBeenLastCalledWith(true)
	})

	it('reports the gamepad gone when the scene is taken down', () => {
		const { onConnectionChange, unmount } = renderSubject()

		unmount()

		expect(onConnectionChange).toHaveBeenLastCalledWith(false)
	})

	it('reports the gamepad gone when it is unplugged while the scene is mounted', async () => {
		const { onConnectionChange } = renderSubject()

		connected.set(false)
		await tick()

		expect(onConnectionChange).toHaveBeenLastCalledWith(false)
	})

	it('hands a gamepad change event to onChange', () => {
		const { onChange } = renderSubject()
		const event: StandardGamepadEvent = { type: 'down', target: 'clusterBottom', value: 1 }

		changeHandlers.get('change')?.(event)

		expect(onChange).toHaveBeenCalledWith(event)
	})
})
