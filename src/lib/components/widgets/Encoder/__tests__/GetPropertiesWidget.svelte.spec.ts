import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { EncoderClient, EncoderProperties } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../GetPropertiesWidget.svelte'
import { supports } from './fixtures/encoder-properties'

interface FlagRow {
	name: string
	properties: EncoderProperties
	ticks: string
	angle: string
}

function renderSubject() {
	return render(Subject, { props: { partID: 'test-part', resourceName: 'test-encoder' } })
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Encoder GetProperties widget', () => {
	beforeEach(() => {
		stageQuery(EncoderClient, 'getProperties', { data: supports(false, true) })
		localStorage.clear()
	})

	it('reads getProperties once, without polling', () => {
		renderSubject()

		expect(queryRequest('getProperties').options.refetchInterval).toBe(false)
	})

	it('reads getProperties again on Refresh', async () => {
		renderSubject()
		const fetchesBefore = queryRequest('getProperties').fetches

		await userEvent.click(screen.getByRole('button', { name: 'Refresh properties' }))

		expect(queryRequest('getProperties').fetches).toBe(fetchesBefore + 1)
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
