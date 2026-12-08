import '../../../../../app.css'

import { fireEvent, render, screen } from '@testing-library/svelte'
import { MachineConnectionEvent } from '@viamrobotics/sdk'
import {
	mutationCall,
	mutationCalls,
	stageConnectionStatus,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { tick } from 'svelte'
import { afterEach, describe, expect, it, type MockInstance, vi } from 'vitest'

import type { StandardGamepadEvent } from '../standard-gamepad-event'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../Webgamepad.svelte'
import { sceneHandlers } from './fixtures/scene-handlers'

const NO_GAMEPAD_REASON = 'No gamepad connected. Press a button on a gamepad to connect it.'

const buttonPress: StandardGamepadEvent = {
	type: 'down',
	target: 'clusterBottom',
	value: 1,
}

const stickHeld: StandardGamepadEvent = {
	type: 'change',
	target: 'leftStick',
	value: { x: 0.6, y: 0 },
}

const neutralStick = [{ event: 'PositionChangeAbs', control: 'AbsoluteX', value: 0 }]

let visibilitySpy: MockInstance | undefined

function readEvent(arg: unknown) {
	if (
		typeof arg !== 'object' ||
		arg === null ||
		!('event' in arg) ||
		!('control' in arg) ||
		!('value' in arg)
	) {
		throw new Error('triggerEvent was sent something that is not an event')
	}

	return { event: arg.event, control: arg.control, value: arg.value }
}

function sentEvents(skip = 0) {
	const events = []
	for (const { args } of mutationCalls().slice(skip)) {
		for (const arg of args) events.push(readEvent(arg))
	}
	return events
}

function renderSubject(resourceName = 'webgamepad') {
	return render(Subject, { props: { partID: 'test-part', resourceName } })
}

async function setGamepadConnected(connected: boolean) {
	sceneHandlers.onconnectionchange(connected)
	await tick()
}

async function play(...events: StandardGamepadEvent[]) {
	for (const event of events) {
		sceneHandlers.onchange(event)
	}

	await tick()
}

function queryToggle() {
	return screen.getByRole('button', { name: 'Forward gamepad' })
}

async function engage() {
	await setGamepadConnected(true)
	await fireEvent.click(queryToggle())
}

async function engageAndPlay(...events: StandardGamepadEvent[]) {
	const rendered = renderSubject()
	await engage()
	await play(...events)
	return { ...rendered, played: mutationCalls().length }
}

function queryAnnouncement() {
	const announcement = screen
		.getAllByRole('status')
		.find((status) => status.classList.contains('sr-only'))

	if (announcement === undefined) throw new Error('The widget drew no announcement')
	return announcement
}

async function hideTab() {
	visibilitySpy = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
	await fireEvent(document, new Event('visibilitychange'))
}

vi.mock('../WebgamepadScene.svelte', async () => {
	const sceneMock = await import('./fixtures/WebgamepadSceneMock.svelte')
	return { default: sceneMock.default }
})

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('InputController.WebGamepad', () => {
	it('heads the section Web gamepad with a Disconnected badge', () => {
		renderSubject()

		expect(screen.getByRole('heading', { name: 'Web gamepad' })).toBeInTheDocument()
		expect(screen.getByText('Disconnected')).toBeInTheDocument()
	})

	it('holds back the toggle with no gamepad and says why', () => {
		renderSubject()

		expect(queryToggle()).toBeDisabled()
		expect(queryToggle()).not.toHaveAttribute('disabled')
		expect(queryToggle()).not.toHaveAttribute('aria-busy')
		expect(queryToggle()).toHaveAccessibleDescription(NO_GAMEPAD_REASON)
	})

	it('keeps the held-back toggle focusable', async () => {
		renderSubject()

		queryToggle().focus()

		expect(queryToggle()).toHaveFocus()
	})

	it('leaves the toggle unpressed when it is pressed with no gamepad', async () => {
		renderSubject()

		await fireEvent.click(queryToggle())

		expect(queryToggle()).toHaveAttribute('aria-pressed', 'false')
	})

	it('has no toggle and says why for a resource not named webgamepad', () => {
		renderSubject('other')

		expect(screen.queryByRole('button', { name: 'Forward gamepad' })).not.toBeInTheDocument()
		expect(screen.queryByText('Disconnected')).not.toBeInTheDocument()
		expect(
			screen.getByText('Gamepad forwarding needs an input controller named webgamepad.')
		).toBeInTheDocument()
	})

	it('sets aria-pressed when the toggle engages forwarding', async () => {
		renderSubject()
		await setGamepadConnected(true)

		await fireEvent.click(queryToggle())

		expect(queryToggle()).toHaveAttribute('aria-pressed', 'true')
	})

	it('clears aria-pressed when the toggle is pressed a second time', async () => {
		renderSubject()
		await engage()

		await fireEvent.click(queryToggle())

		expect(queryToggle()).toHaveAttribute('aria-pressed', 'false')
	})

	it('sends no TriggerEvent before engaging', async () => {
		renderSubject()
		await setGamepadConnected(true)

		await play(buttonPress)

		expect(mutationCalls()).toEqual([])
	})

	it.each([
		{
			label: 'a button down',
			gamepad: { type: 'down', target: 'clusterBottom', value: 1 },
			sent: [{ event: 'ButtonPress', control: 'ButtonSouth', value: 1 }],
		},
		{
			label: 'a button up',
			gamepad: { type: 'up', target: 'clusterBottom', value: 0 },
			sent: [{ event: 'ButtonRelease', control: 'ButtonSouth', value: 0 }],
		},
		{
			label: 'a d-pad up pressed',
			gamepad: { type: 'down', target: 'directionalTop', value: 1 },
			sent: [{ event: 'PositionChangeAbs', control: 'AbsoluteHat0Y', value: -1 }],
		},
		{
			label: 'a d-pad up released',
			gamepad: { type: 'up', target: 'directionalTop', value: 0 },
			sent: [{ event: 'PositionChangeAbs', control: 'AbsoluteHat0Y', value: 0 }],
		},
		{
			label: 'a d-pad right pressed',
			gamepad: { type: 'down', target: 'directionalRight', value: 1 },
			sent: [{ event: 'PositionChangeAbs', control: 'AbsoluteHat0X', value: 1 }],
		},
		{
			label: 'a trigger change',
			gamepad: { type: 'change', target: 'leftTrigger', value: 0.5 },
			sent: [{ event: 'PositionChangeAbs', control: 'AbsoluteZ', value: 0.5 }],
		},
		{
			label: 'a left stick change',
			gamepad: { type: 'change', target: 'leftStick', value: { x: 0.6, y: -0.2 } },
			sent: [
				{ event: 'PositionChangeAbs', control: 'AbsoluteX', value: 0.6 },
				{ event: 'PositionChangeAbs', control: 'AbsoluteY', value: -0.2 },
			],
		},
		{
			label: 'a right stick change',
			gamepad: { type: 'change', target: 'rightStick', value: { x: -0.4, y: 0.8 } },
			sent: [
				{ event: 'PositionChangeAbs', control: 'AbsoluteRX', value: -0.4 },
				{ event: 'PositionChangeAbs', control: 'AbsoluteRY', value: 0.8 },
			],
		},
		{
			label: 'an unknown target',
			gamepad: { type: 'down', target: 'mystery', value: 1 },
			sent: [{ event: 'ButtonPress', control: 'mystery', value: 1 }],
		},
	])('sends the RDK event for $label', async ({ gamepad, sent }) => {
		renderSubject()
		await engage()

		await play(gamepad)

		expect(sentEvents()).toEqual(sent)
	})

	it('shows a failed TriggerEvent in the section error indicator', async () => {
		renderSubject()
		await engage()
		await play(buttonPress)

		await mutationCall('triggerEvent').reject(new Error('trigger refused'))

		expect(
			screen.getByRole('button', { name: 'Web gamepad: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})

	it('releases forwarding on window blur', async () => {
		renderSubject()
		await engage()

		await fireEvent.blur(window)

		expect(queryToggle()).toHaveAttribute('aria-pressed', 'false')
	})

	it('announces Gamepad connected. when a gamepad connects', async () => {
		renderSubject()

		await setGamepadConnected(true)

		expect(queryAnnouncement()).toHaveTextContent('Gamepad connected.')
	})

	it('announces that forwarding stopped when the window blurs', async () => {
		renderSubject()
		await engage()

		await fireEvent.blur(window)

		expect(queryAnnouncement()).toHaveTextContent('Forwarding stopped.')
	})

	it('releases forwarding on unplug', async () => {
		renderSubject()
		await engage()

		await setGamepadConnected(false)

		expect(queryToggle()).toHaveAttribute('aria-pressed', 'false')
		expect(queryToggle()).toBeDisabled()
	})

	it('announces an unplug that stops forwarding', async () => {
		renderSubject()
		await engage()

		await setGamepadConnected(false)

		expect(queryAnnouncement()).toHaveTextContent('Gamepad disconnected. Forwarding stopped.')
	})
})

describe('InputController.WebGamepad release', () => {
	afterEach(() => {
		visibilitySpy?.mockRestore()
		visibilitySpy = undefined
	})

	it.each([
		{ path: 'the window blurs', release: () => fireEvent.blur(window) },
		{ path: 'the tab is hidden with no blur', release: () => hideTab() },
	])('sends the neutral event for a held stick when $path', async ({ release }) => {
		const { played } = await engageAndPlay(stickHeld)

		await release()

		expect(sentEvents(played)).toEqual(neutralStick)
	})

	it('sends the neutral event for a held stick when the widget is unmounted', async () => {
		const { played, unmount } = await engageAndPlay(stickHeld)

		unmount()

		expect(sentEvents(played)).toEqual(neutralStick)
	})

	it('sends the neutral event for a held stick when the machine connection drops', async () => {
		const { played } = await engageAndPlay(stickHeld)

		stageConnectionStatus(MachineConnectionEvent.RECONNECTING)
		await tick()

		expect(sentEvents(played)).toEqual(neutralStick)
	})

	it('leaves forwarding on when the tab becomes visible', async () => {
		const { played } = await engageAndPlay(stickHeld)

		await fireEvent(document, new Event('visibilitychange'))

		expect(queryToggle()).toHaveAttribute('aria-pressed', 'true')
		expect(sentEvents(played)).toEqual([])
	})

	it('sends ButtonRelease 0 for a held button on a second press of the toggle', async () => {
		const { played } = await engageAndPlay(buttonPress)

		await fireEvent.click(queryToggle())

		expect(sentEvents(played)).toEqual([
			{ event: 'ButtonRelease', control: 'ButtonSouth', value: 0 },
		])
	})

	it('sends nothing on release when every control is at rest', async () => {
		const { played } = await engageAndPlay(stickHeld, { ...stickHeld, value: { x: 0, y: 0 } })

		await fireEvent.blur(window)

		expect(sentEvents(played)).toEqual([])
	})

	it('sends the neutral events once when blur is followed by a hidden tab', async () => {
		const { played } = await engageAndPlay(stickHeld)

		await fireEvent.blur(window)
		await hideTab()

		expect(sentEvents(played)).toEqual(neutralStick)
	})

	it('takes the toggle away while the machine connection is reconnecting', async () => {
		renderSubject()
		await engage()

		stageConnectionStatus(MachineConnectionEvent.RECONNECTING)
		await tick()

		expect(screen.queryByRole('button', { name: 'Forward gamepad' })).not.toBeInTheDocument()
	})

	it('stays off after the machine connection returns', async () => {
		await engageAndPlay(stickHeld)
		stageConnectionStatus(MachineConnectionEvent.RECONNECTING)
		await tick()
		stageConnectionStatus(MachineConnectionEvent.CONNECTED)
		await tick()
		await setGamepadConnected(true)
		const sentBefore = mutationCalls().length

		await play(stickHeld)

		expect(queryToggle()).toHaveAttribute('aria-pressed', 'false')
		expect(sentEvents(sentBefore)).toEqual([])
	})
})

describe('InputController.WebGamepad in a 320 px pane', () => {
	it.each([
		{ state: 'not named webgamepad', resourceName: 'test-resource', isEngaged: false },
		{ state: 'named webgamepad with no gamepad', resourceName: 'webgamepad', isEngaged: false },
		{ state: 'connected and forwarding', resourceName: 'webgamepad', isEngaged: true },
	])('does not scroll horizontally when $state', async ({ resourceName, isEngaged }) => {
		const { pane, root } = await renderInPane(Subject, { resourceName })
		if (isEngaged) await engage()

		await expect
			.poll(() => root.scrollWidth - root.clientWidth, { message: 'widget root overflow' })
			.toBeLessThanOrEqual(0)

		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
