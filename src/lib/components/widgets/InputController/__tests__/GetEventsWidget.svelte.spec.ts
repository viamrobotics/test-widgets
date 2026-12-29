import '../../../../../app.css'

import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { inputControllerApi, InputControllerClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../GetEventsWidget.svelte'

const stubEvents: StubEvent[] = [
	{ control: 'ButtonSouth', event: 'ButtonPress', value: 1 },
	{ control: 'AbsoluteX', event: 'PositionChangeAbs', value: -0.18 },
	{ control: 'ButtonEast', event: 'ButtonRelease', value: 0 },
]

const noEvents: StubEvent[] = []

const props = { partID: 'test-part', resourceName: 'test-input-controller' }

interface StubEvent {
	control: string
	event: string
	value: number
	time?: { seconds: bigint; nanos: number }
}

function toEvents(events: StubEvent[] | undefined) {
	return events?.map((event) => new inputControllerApi.Event(event))
}

function stageEvents(events: StubEvent[] | undefined) {
	stageQuery(InputControllerClient, 'getEvents', { data: toEvents(events) })
}

function renderSubject() {
	render(InWidgetsProvider, { props: { component: Subject, props } })
}

function squash(element: Element | undefined) {
	return element?.textContent?.replaceAll(/\s+/gu, ' ').trim()
}

function readRows() {
	const terms = screen.getAllByRole('term')
	const definitions = screen.getAllByRole('definition')
	return terms.map((term, index) => ({
		control: squash(term),
		value: squash(definitions[index * 2]),
		line: squash(definitions[index * 2 + 1]),
	}))
}

function dotOf(control: string) {
	const index = screen.getAllByRole('term').findIndex((term) => squash(term) === control)
	return screen.getAllByRole('definition')[index * 2]?.querySelector('[aria-hidden="true"]')
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('InputController GetEvents widget', () => {
	beforeEach(() => {
		localStorage.clear()
		stageEvents(stubEvents)
	})

	it('polls getEvents every second', () => {
		renderSubject()

		expect(queryRequest('getEvents').options.refetchInterval).toBe(1000)
	})

	it('stops polling getEvents when Pause is pressed', async () => {
		renderSubject()

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(queryRequest('getEvents').options.refetchInterval).toBe(false)
	})

	it('lists one row per control, sorted by name', () => {
		renderSubject()

		expect(readRows().map((row) => row.control)).toEqual(['AbsoluteX', 'ButtonEast', 'ButtonSouth'])
	})

	it('reads a button as Pressed or Released and an axis as its number', () => {
		renderSubject()

		expect(readRows().map(({ control, value }) => ({ control, value }))).toEqual([
			{ control: 'AbsoluteX', value: '-0.18' },
			{ control: 'ButtonEast', value: 'Released' },
			{ control: 'ButtonSouth', value: 'Pressed' },
		])
	})

	it('reads a button value other than 1 as Released', () => {
		stageEvents([{ control: 'ButtonSouth', event: 'ButtonChange', value: 2 }])

		renderSubject()

		expect(readRows()).toEqual([
			{ control: 'ButtonSouth', value: 'Released', line: 'ButtonChange -' },
		])
	})

	it('puts each event name on the line of its control', () => {
		renderSubject()

		expect(readRows().map(({ control, line }) => ({ control, line }))).toEqual([
			{ control: 'AbsoluteX', line: 'PositionChangeAbs -' },
			{ control: 'ButtonEast', line: 'ButtonRelease -' },
			{ control: 'ButtonSouth', line: 'ButtonPress -' },
		])
	})

	it('draws a pressed button dot in a different color from a released one', () => {
		renderSubject()

		const pressed = dotOf('ButtonSouth')
		const released = dotOf('ButtonEast')
		if (!pressed || !released) throw new Error('A button row drew no status dot')

		expect(getComputedStyle(pressed).backgroundColor).not.toBe(
			getComputedStyle(released).backgroundColor
		)
	})

	it('draws the value box as wide for Pressed as for Released', () => {
		renderSubject()

		const widthOf = (value: string) =>
			screen.getByText(value, { selector: '.readout-value' }).parentElement?.getBoundingClientRect()
				.width

		expect(widthOf('Pressed')).toBe(widthOf('Released'))
	})

	it('draws no status dot for an axis', () => {
		renderSubject()

		expect(dotOf('AbsoluteX')).toBeNull()
	})

	it('reads the event name, the clock seconds and the milliseconds from the event time', () => {
		stageEvents([
			{
				control: 'ButtonSouth',
				event: 'ButtonPress',
				value: 1,
				time: { seconds: 1_700_000_000n, nanos: 250_000_000 },
			},
		])

		renderSubject()

		const [row] = readRows()
		expect(
			row?.line,
			'seconds 20 and .250 hold in every zone, the hour and minute follow it'
		).toMatch(/^ButtonPress \d{2}:\d{2}:20\.250$/u)
	})

	it('reads a dash for an event with no time', () => {
		stageEvents([{ control: 'ButtonEast', event: 'ButtonRelease', value: 0 }])

		renderSubject()

		expect(readRows()).toEqual([
			{ control: 'ButtonEast', value: 'Released', line: 'ButtonRelease -' },
		])
	})

	it.each([
		{ label: 'an empty list', response: noEvents },
		{ label: 'a failed read', response: undefined },
	])('shows a dash in a group named Events when the response is $label', ({ response }) => {
		stageQuery(InputControllerClient, 'getEvents', {
			data: toEvents(response),
			error: response === undefined ? new Error('events unavailable') : undefined,
		})

		renderSubject()

		expect(screen.getByRole('group', { name: 'Events' }).textContent?.trim()).toBe('-')
		expect(screen.queryByRole('term')).not.toBeInTheDocument()
	})

	it("shows the query error in the section's error indicator under the GetEvents heading", () => {
		stageQuery(InputControllerClient, 'getEvents', { error: new Error('events unavailable') })

		renderSubject()

		expect(screen.getByRole('heading', { name: 'GetEvents' })).toBeInTheDocument()
		expect(
			screen.getByRole('button', { name: 'GetEvents: 1 error, show details' })
		).toBeInTheDocument()
	})
})

describe('InputController GetEvents widget in a 320 px pane', () => {
	it('does not scroll horizontally with a long control name', async () => {
		stageEvents([
			{
				control: 'AbsoluteHat0YWithAVeryLongControlNameThatKeepsGoing',
				event: 'PositionChangeAbs',
				value: -1,
			},
			{
				control: 'ButtonSouth',
				event: 'PositionChangeRel',
				value: 1,
			},
			{ control: 'ButtonEast', event: 'ButtonRelease', value: 0 },
		])

		const { pane, root } = await renderInPane(Subject)

		await expect
			.poll(() => root.scrollWidth - root.clientWidth, { message: 'widget root overflow' })
			.toBeLessThanOrEqual(0)

		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})

	it('keeps a long event name and its time inside the pane', async () => {
		stageEvents([
			{
				control: 'AbsoluteY',
				event: 'PositionChangeAbsWithAVeryLongEventNameThatKeepsGoing',
				value: 0.5,
				time: { seconds: 1_700_000_000n, nanos: 250_000_000 },
			},
		])
		const { pane } = await renderInPane(Subject)

		const line = screen.getAllByRole('definition')[1]
		expect(line?.getBoundingClientRect().right).toBeLessThanOrEqual(
			pane.getBoundingClientRect().right
		)
		expect(line?.scrollWidth).toBe(line?.clientWidth)
	})
})
