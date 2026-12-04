import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { EncoderClient, EncoderProperties } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Subject from '../GetPropertiesWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

interface FlagRow {
	name: string
	properties: EncoderProperties
	ticks: string
	angle: string
}

const supports = (angleDegreesSupported: boolean, ticksCountSupported: boolean) =>
	new EncoderProperties({ angleDegreesSupported, ticksCountSupported })

const renderSubject = () =>
	render(Subject, { props: { partID: 'test-part', resourceName: 'test-encoder' } })

describe('Encoder GetProperties widget', () => {
	beforeEach(() => {
		stageQuery(EncoderClient, 'getProperties', { data: supports(false, true) })
		localStorage.clear()
	})

	it('polls getProperties at the stored rate and stops when Pause is pressed', async () => {
		vi.useFakeTimers()
		onTestFinished(() => {
			vi.useRealTimers()
		})
		renderSubject()

		vi.advanceTimersByTime(3000)
		expect(queryRequest('getProperties').fetches, 'fetches while polling').toBe(4)

		await fireEvent.click(screen.getByRole('button', { name: 'Pause' }))
		vi.advanceTimersByTime(3000)

		expect(queryRequest('getProperties').fetches, 'fetches after Pause').toBe(4)
	})

	it('refetches the properties when Refresh is pressed while paused', async () => {
		renderSubject()
		await fireEvent.click(screen.getByRole('button', { name: 'Pause' }))
		const fetchesBefore = queryRequest('getProperties').fetches

		await fireEvent.click(screen.getByRole('button', { name: 'Refresh' }))

		expect(queryRequest('getProperties').fetches).toBe(fetchesBefore + 1)
	})

	it('keeps the poll rate the person picked when the widget mounts again', async () => {
		const { unmount } = renderSubject()
		await userEvent.click(screen.getByRole('combobox', { name: 'Updates' }))
		await userEvent.click(await screen.findByRole('option', { name: 'every 5 seconds' }))
		unmount()

		renderSubject()

		expect(screen.getByRole('combobox', { name: 'Updates' })).toHaveTextContent('every 5 seconds')
	})

	it('draws the poll control after the support rows', () => {
		renderSubject()

		const lastRow = screen.getByRole('group', { name: 'Angle degrees' })
		const pause = screen.getByRole('button', { name: 'Pause' })

		expect(
			lastRow.compareDocumentPosition(pause) & Node.DOCUMENT_POSITION_FOLLOWING,
			'Pause follows the Angle degrees row'
		).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
	})

	it.each<FlagRow>([
		{
			name: 'ticks only',
			properties: supports(false, true),
			ticks: 'Supported',
			angle: 'Not supported',
		},
		{
			name: 'angle only',
			properties: supports(true, false),
			ticks: 'Not supported',
			angle: 'Supported',
		},
		{ name: 'both', properties: supports(true, true), ticks: 'Supported', angle: 'Supported' },
		{
			name: 'neither',
			properties: supports(false, false),
			ticks: 'Not supported',
			angle: 'Not supported',
		},
	])(
		'names each value by its label when the encoder supports $name',
		({ properties, ticks, angle }) => {
			stageQuery(EncoderClient, 'getProperties', { data: properties })

			renderSubject()

			expect(
				screen.getByRole('group', { name: 'Ticks count' }),
				'Ticks count row'
			).toHaveTextContent(ticks)
			expect(
				screen.getByRole('group', { name: 'Angle degrees' }),
				'Angle degrees row'
			).toHaveTextContent(angle)
		}
	)

	it('shows a dash in each row when the read fails', () => {
		stageQuery(EncoderClient, 'getProperties', { error: new Error('properties unavailable') })

		renderSubject()

		expect(screen.getByRole('group', { name: 'Ticks count' }), 'Ticks count row').toHaveTextContent(
			'-'
		)
		expect(
			screen.getByRole('group', { name: 'Angle degrees' }),
			'Angle degrees row'
		).toHaveTextContent('-')
	})

	it("shows the query error in the section's error indicator", () => {
		stageQuery(EncoderClient, 'getProperties', { error: new Error('properties unavailable') })

		renderSubject()

		expect(
			screen.getByRole('button', { name: 'GetProperties: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})
})

describe('Encoder GetProperties widget in a 320 px pane', () => {
	it('does not scroll horizontally with both rows drawn', async () => {
		stageQuery(EncoderClient, 'getProperties', { data: supports(true, true) })
		const { pane, root } = await renderInPane(Subject)
		await screen.findByRole('group', { name: 'Angle degrees' })

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
