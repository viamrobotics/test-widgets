import { render, screen, within } from '@testing-library/svelte'
import { GantryClient } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Subject from '../GetLengthsWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const renderSubject = () =>
	render(Subject, {
		props: { partID: 'test-part', resourceName: 'test-gantry' },
	})

describe('Gantry GetLengths widget', () => {
	it('shows one readout per axis with its length in mm', () => {
		stageQuery(GantryClient, 'getLengths', { data: [1000, 600, 1500] })

		renderSubject()

		const axes = within(screen.getByRole('group', { name: 'Axis lengths' }))
		expect(axes.getByRole('group', { name: 'Axis 0' })).toHaveTextContent('1000.00 mm')
		expect(axes.getByRole('group', { name: 'Axis 1' })).toHaveTextContent('600.00 mm')
		expect(axes.getByRole('group', { name: 'Axis 2' })).toHaveTextContent('1500.00 mm')
	})

	it('draws no axis before the lengths arrive', () => {
		renderSubject()

		expect(screen.queryByRole('group', { name: /^Axis \d/u })).not.toBeInTheDocument()
	})

	it('reads getLengths once, without polling', () => {
		stageQuery(GantryClient, 'getLengths', { data: [1000, 600, 1500] })

		renderSubject()

		expect(queryRequest('getLengths').options).toEqual({ refetchInterval: false })
	})

	it("shows the query error in the section's error indicator", () => {
		stageQuery(GantryClient, 'getLengths', { error: new Error('lengths unavailable') })

		renderSubject()

		expect(
			screen.getByRole('button', { name: 'GetLengths: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})
})

describe('Gantry GetLengths widget in a 320 px pane', () => {
	it('does not scroll horizontally with four-digit lengths on three axes', async () => {
		stageQuery(GantryClient, 'getLengths', { data: [8888.88, 1234.56, 9999.99] })

		const { pane, root } = await renderInPane(Subject)

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
