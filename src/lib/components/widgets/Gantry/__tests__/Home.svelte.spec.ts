import { fireEvent, render, screen, waitFor } from '@testing-library/svelte'
import { GantryClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import { isWholeOnRowOf } from '#lib/components/__tests__/fixtures/is-whole-on-row-of.js'
import {
	mutationCall,
	mutationCalls,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../Home.svelte'
import MoveToPosition from '../MoveToPositionWidget.svelte'

const props = { partID: 'test-part', resourceName: 'test-gantry' }

function renderSubject() {
	render(InWidgetsProvider, { props: { component: Subject, props } })
}

function homeButton() {
	return screen.getByRole('button', { name: 'Home' })
}

async function pressHome() {
	await fireEvent.click(homeButton())
}

async function waitForHomeToSettle() {
	await waitFor(() => {
		expect(homeButton()).not.toBeDisabled()
	})
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Gantry Home widget', () => {
	it('runs Home with no arguments when Home is pressed', async () => {
		renderSubject()

		await pressHome()

		expect(mutationCall('home').args).toEqual([])
	})

	it('sends nothing from a second press while its Home is in flight', async () => {
		renderSubject()
		await pressHome()

		await pressHome()

		expect(mutationCalls()).toHaveLength(1)
	})

	it('describes Home with the reason while its call is in flight', async () => {
		renderSubject()

		await pressHome()

		expect(homeButton()).toBeDisabled()
		expect(homeButton()).not.toHaveAttribute('disabled')
		expect(homeButton()).not.toHaveAttribute('aria-busy')
		expect(homeButton()).toHaveAccessibleDescription(
			'Homing is in progress. Wait for it to finish.'
		)
	})

	it('describes Home with the reason while a move from another widget is in flight', async () => {
		stageQuery(GantryClient, 'getPosition', { data: [11, 22] })
		render(InWidgetsProvider, { props: { component: [Subject, MoveToPosition], props } })

		await fireEvent.click(screen.getByRole('button', { name: /execute/iu }))

		expect(homeButton()).toBeDisabled()
		expect(homeButton()).not.toHaveAttribute('disabled')
		expect(homeButton()).not.toHaveAttribute('aria-busy')
		expect(homeButton()).toHaveAccessibleDescription('Wait for the move in flight to finish.')
	})

	it('writes "Home failed" to its status line after the call rejects', async () => {
		renderSubject()
		await pressHome()

		await mutationCall('home').reject(new Error('homing failed'))

		await waitFor(() => {
			expect(screen.getByTestId('status-line')).toHaveTextContent('Home failed')
		})
	})

	it('keeps the last Homed result after a later Home fails', async () => {
		renderSubject()
		await pressHome()
		await mutationCall('home').resolve(true)
		await waitForHomeToSettle()
		await pressHome()

		await mutationCall('home').reject(new Error('homing failed'))

		await waitFor(() => {
			expect(screen.getByTestId('status-line')).toHaveTextContent('Home failed')
		})

		expect(screen.getByRole('group', { name: 'Homed' })).toHaveTextContent('Yes')
	})

	it('clears the failure line when Home is pressed again', async () => {
		renderSubject()
		await pressHome()
		await mutationCall('home').reject(new Error('homing failed'))
		await waitFor(() => {
			expect(screen.getByTestId('status-line')).toHaveTextContent('Home failed')
		})

		await pressHome()

		expect(screen.getByTestId('status-line').textContent).toBe('')
	})

	it('writes no failure line when the call succeeds', async () => {
		renderSubject()
		await pressHome()

		await mutationCall('home').resolve(true)
		await waitForHomeToSettle()

		expect(screen.getByTestId('status-line').textContent).toBe('')
	})

	it('reads Homed as a dash with no status dot before a run', () => {
		renderSubject()

		expect(screen.getByRole('group', { name: 'Homed' })).toHaveTextContent('-')
		expect(screen.queryByRole('img', { name: 'Homed' })).not.toBeInTheDocument()
	})

	it('reads Homed as a status dot with Yes after a run that homed', async () => {
		renderSubject()
		await pressHome()

		await mutationCall('home').resolve(true)

		const homed = screen.getByRole('group', { name: 'Homed' })
		expect(homed).toHaveTextContent('Yes')
		expect(screen.getByRole('img', { name: 'Homed' })).toBeInTheDocument()
	})

	it('reads Homed as No after a run that did not home', async () => {
		renderSubject()
		await pressHome()

		await mutationCall('home').resolve(false)

		expect(screen.getByRole('group', { name: 'Homed' })).toHaveTextContent('No')
		expect(screen.getByRole('img', { name: 'Not homed' })).toBeInTheDocument()
	})

	it("shows the mutation error in the section's error indicator", async () => {
		renderSubject()
		await pressHome()

		await mutationCall('home').reject(new Error('homing failed'))
		await fireEvent.click(screen.getByRole('button', { name: 'Home: 1 error, show details' }))

		expect(screen.getByText(/homing failed/iu)).toBeInTheDocument()
	})
})

describe('Gantry Home widget in a 320 px pane', () => {
	it('does not scroll horizontally after a run that homed', async () => {
		const { pane, root } = await renderInPane(Subject)
		await pressHome()
		await mutationCall('home').resolve(true)

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})

	it('puts the Home button and its Homed result on one row', async () => {
		await renderInPane(Subject)
		await pressHome()
		await mutationCall('home').resolve(true)

		const button = homeButton().getBoundingClientRect()
		const result = screen.getByRole('group', { name: 'Homed' }).getBoundingClientRect()
		expect(result.top, 'the result starts above the button bottom').toBeLessThan(button.bottom)
		expect(button.top, 'the button starts above the result bottom').toBeLessThan(result.bottom)
		expect(button.left).toBeGreaterThan(result.right)
	})
})

describe('Gantry Home status in a 320 px pane', () => {
	it('shows a failure whole on the row of its button', async () => {
		await renderInPane(Subject)
		await pressHome()

		await mutationCall('home').reject(new Error('refused'))

		await waitFor(() => {
			expect(screen.getByTestId('status-line').textContent.trim()).toMatch(/failed$/u)
		})

		expect(isWholeOnRowOf(screen.getByTestId('status-line'), homeButton())).toBe(true)
	})
})
