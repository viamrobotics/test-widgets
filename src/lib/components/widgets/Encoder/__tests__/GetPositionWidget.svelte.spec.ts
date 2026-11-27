import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { EncoderClient, EncoderPositionType, EncoderProperties } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Subject from '../GetPositionWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

interface PositionRow {
	name: string
	position: [number, EncoderPositionType] | undefined
	text: string
}

const supports = (angleDegreesSupported: boolean, ticksCountSupported: boolean) =>
	new EncoderProperties({ angleDegreesSupported, ticksCountSupported })

const stageSupported = (angleDegreesSupported: boolean, ticksCountSupported: boolean) => {
	stageQuery(EncoderClient, 'getProperties', {
		data: supports(angleDegreesSupported, ticksCountSupported),
	})
	stageQuery(EncoderClient, 'getPosition', {
		data: [0, EncoderPositionType.UNSPECIFIED],
	})
}

const renderSubject = () =>
	render(Subject, {
		props: { partID: 'test-part', resourceName: 'test-encoder' },
	})

const positionTypeField = () => screen.getByRole('combobox', { name: 'Position type' })

const pickPositionType = async (name: string) => {
	await userEvent.click(positionTypeField())
	await userEvent.click(await screen.findByRole('option', { name }))
}

const readoutText = () =>
	screen.getByRole('group', { name: 'Position' }).textContent.replaceAll(/\s+/gu, ' ').trim()

describe('Encoder GetPosition widget', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('reads getProperties once, with no poll', () => {
		renderSubject()

		expect(queryRequest('getProperties').options.refetchInterval).toBe(false)
	})

	it.each<PositionRow>([
		{
			name: 'an angle in degrees with one decimal',
			position: [123.456, EncoderPositionType.ANGLE_DEGREES],
			text: '123.5 °',
		},
		{
			name: 'ticks with two decimals and a ticks unit',
			position: [987.654, EncoderPositionType.TICKS_COUNT],
			text: '987.65 ticks',
		},
		{
			name: 'an unspecified type with two decimals and no unit',
			position: [987.654, EncoderPositionType.UNSPECIFIED],
			text: '987.65',
		},
	])('reads $name in the Position readout', ({ position, text }) => {
		stageQuery(EncoderClient, 'getProperties', { data: supports(true, true) })
		stageQuery(EncoderClient, 'getPosition', { data: position })

		renderSubject()

		expect(readoutText()).toBe(text)
	})

	it('polls getPosition at the stored rate and stops when Pause is pressed', async () => {
		vi.useFakeTimers()
		onTestFinished(() => {
			vi.useRealTimers()
		})
		stageSupported(false, true)
		renderSubject()

		vi.advanceTimersByTime(3000)
		expect(queryRequest('getPosition').fetches, 'fetches while polling').toBe(4)

		await fireEvent.click(screen.getByRole('button', { name: 'Pause' }))
		vi.advanceTimersByTime(3000)

		expect(queryRequest('getPosition').fetches, 'fetches after Pause').toBe(4)
	})

	it('fetches the position again when Refresh is pressed while paused', async () => {
		stageSupported(false, true)
		renderSubject()
		await fireEvent.click(screen.getByRole('button', { name: 'Pause' }))
		const fetchesBefore = queryRequest('getPosition').fetches

		await fireEvent.click(screen.getByRole('button', { name: 'Refresh' }))

		expect(queryRequest('getPosition').fetches).toBe(fetchesBefore + 1)
	})

	it('shows the type the properties picked in the Position type field', () => {
		stageSupported(false, true)

		renderSubject()

		expect(positionTypeField()).toHaveTextContent('Ticks count')
	})

	it('requests the type the person picks, over the one the properties picked', async () => {
		stageSupported(true, true)
		renderSubject()
		expect(queryRequest('getPosition').args).toEqual([EncoderPositionType.ANGLE_DEGREES])

		await pickPositionType('Ticks count')

		expect(queryRequest('getPosition').args).toEqual([EncoderPositionType.TICKS_COUNT])
	})

	it('requests the unspecified type after the person picks Unspecified', async () => {
		stageSupported(true, true)
		renderSubject()

		await pickPositionType('Unspecified')

		expect(queryRequest('getPosition').args).toEqual([EncoderPositionType.UNSPECIFIED])
	})

	it('requests the unspecified type the field shows when the properties fail to load', () => {
		stageQuery(EncoderClient, 'getProperties', { error: new Error('unimplemented') })

		renderSubject()

		expect(positionTypeField()).toHaveTextContent('Unspecified')
		expect(queryRequest('getPosition').args).toEqual([EncoderPositionType.UNSPECIFIED])
		expect(queryRequest('getPosition').fetches).toBe(1)
	})

	it('requests a picked type when the properties fail to load', async () => {
		stageQuery(EncoderClient, 'getProperties', { error: new Error('unimplemented') })
		renderSubject()

		await pickPositionType('Angle degrees')

		expect(queryRequest('getPosition').args).toEqual([EncoderPositionType.ANGLE_DEGREES])
	})

	it.each([
		{ name: 'before the properties load', properties: undefined, fetches: 0 },
		{ name: 'once the properties load', properties: supports(false, true), fetches: 1 },
	])('fetches the position $fetches times $name', ({ properties, fetches }) => {
		if (properties !== undefined) stageQuery(EncoderClient, 'getProperties', { data: properties })

		renderSubject()

		expect(queryRequest('getPosition').fetches).toBe(fetches)
	})

	it("shows the query error in the section's error indicator", async () => {
		stageQuery(EncoderClient, 'getProperties', { data: supports(false, true) })
		stageQuery(EncoderClient, 'getPosition', { error: new Error('encoder position unavailable') })

		renderSubject()
		await fireEvent.focusIn(
			screen.getByRole('button', { name: 'GetPosition: 1 error, copy to clipboard' })
		)

		expect(screen.getByText(/encoder position unavailable/iu)).toBeInTheDocument()
	})
})

describe('Encoder GetPosition widget in a 320 px pane', () => {
	it('does not scroll horizontally for a long position of an unspecified type', async () => {
		stageQuery(EncoderClient, 'getProperties', { data: supports(true, true) })
		stageQuery(EncoderClient, 'getPosition', {
			data: [123456789012.345, EncoderPositionType.UNSPECIFIED],
		})
		const { pane, root } = await renderInPane(Subject)
		await screen.findByRole('group', { name: 'Position' })

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
