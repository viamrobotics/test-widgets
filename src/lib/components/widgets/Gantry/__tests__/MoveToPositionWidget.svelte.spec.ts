import { fireEvent, render, screen, waitFor } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { GantryClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/__fixtures__/InWidgetsProvider.svelte'
import {
	mutationCall,
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Home from '../Home.svelte'
import Subject from '../MoveToPositionWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const PROPS = { partID: 'test-part', resourceName: 'test-gantry' }

const renderSubject = () =>
	render(InWidgetsProvider, { props: { component: Subject, props: PROPS } })

const executeButton = () => screen.getByRole('button', { name: /execute/iu })

describe('Gantry MoveToPosition widget', () => {
	beforeEach(() => {
		stageQuery(GantryClient, 'getPosition', { data: [11, 22] })
	})

	it('fills the Position inputs from the current positions', () => {
		renderSubject()

		const inputs = screen.getAllByRole('spinbutton', { name: /^position/iu })

		expect(inputs[0]).toHaveValue(11)
		expect(inputs[1]).toHaveValue(22)
	})

	it('calls the moveToPosition mutation with the edited position, the live position for the rest, and default speeds', async () => {
		renderSubject()
		const [input] = screen.getAllByRole('spinbutton', { name: /^position/iu })
		if (input === undefined) throw new Error('No Position input rendered')
		await userEvent.clear(input)
		await userEvent.click(input)
		await userEvent.keyboard('77{Enter}')

		await userEvent.click(executeButton())

		expect(mutationCall('moveToPosition').args).toEqual([
			[77, 22],
			[50, 50],
		])
	})

	it('reads the position once, with no timer', () => {
		renderSubject()

		expect(queryRequest('getPosition').options).toEqual({ refetchInterval: false })
	})

	it('reads the position again from Refresh', async () => {
		renderSubject()
		const before = queryRequest('getPosition').fetches

		await userEvent.click(screen.getByRole('button', { name: 'Refresh position' }))

		expect(queryRequest('getPosition').fetches).toBe(before + 1)
	})

	it('reads the position again after a move', async () => {
		renderSubject()
		const before = queryRequest('getPosition').fetches
		await userEvent.click(executeButton())

		await mutationCall('moveToPosition').resolve()

		await waitFor(() => {
			expect(queryRequest('getPosition').fetches).toBe(before + 1)
		})
	})

	it('reads the position again after a move that fails', async () => {
		renderSubject()
		const before = queryRequest('getPosition').fetches
		await userEvent.click(executeButton())

		await mutationCall('moveToPosition').reject(new Error('gantry refused to move'))

		await waitFor(() => {
			expect(queryRequest('getPosition').fetches).toBe(before + 1)
		})
	})

	it('describes Execute with the busy reason while another motion call is in flight', async () => {
		render(InWidgetsProvider, { props: { component: [Subject, Home], props: PROPS } })

		await fireEvent.click(screen.getByRole('button', { name: 'Home' }))

		expect(executeButton()).toBeDisabled()
		expect(executeButton()).not.toHaveAttribute('disabled')
		expect(executeButton()).not.toHaveAttribute('aria-busy')
		expect(executeButton()).toHaveAccessibleDescription('Wait for the move in flight to finish.')
	})

	it("shows the move error in the section's error indicator", async () => {
		renderSubject()
		await userEvent.click(executeButton())

		await mutationCall('moveToPosition').reject(new Error('gantry refused to move'))

		expect(
			screen.getByRole('button', { name: 'MoveToPosition: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})
})

describe('Gantry MoveToPosition widget in a 320 px pane', () => {
	it('does not scroll horizontally with two axes', async () => {
		stageQuery(GantryClient, 'getPosition', { data: [11, 22] })

		const { pane, root } = await renderInPane(Subject)

		expect(screen.getAllByRole('spinbutton')).toHaveLength(4)
		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
