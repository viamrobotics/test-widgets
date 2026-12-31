import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { GantryClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import { expectHeldBack } from '#lib/components/__tests__/fixtures/expect-held-back.js'
import { executeButton, statusLine } from '#lib/components/__tests__/fixtures/locators.js'
import {
	mutationCall,
	mutationCalls,
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { flushSync } from 'svelte'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { page } from 'vitest/browser'

import { isWholeOnRowOf } from '../../../__tests__/fixtures/is-whole-on-row-of'
import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Home from '../Home.svelte'
import Subject from '../MoveToPositionWidget.svelte'

const props = { partID: 'test-part', resourceName: 'test-gantry' }

function renderSubject() {
	render(InWidgetsProvider, { props: { component: Subject, props } })
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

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

	it('sends an unedited axis to where the gantry is now, after something else moved it', async () => {
		renderSubject()
		const [input] = screen.getAllByRole('spinbutton', { name: /^position/iu })
		if (input === undefined) throw new Error('No Position input rendered')
		await userEvent.clear(input)
		await userEvent.click(input)
		await userEvent.keyboard('77{Enter}')

		stageQuery(GantryClient, 'getPosition', { data: [11, 200] })
		flushSync()
		await userEvent.click(executeButton())

		expect(queryRequest('getPosition').options).toEqual({ refetchInterval: 500 })
		expect(mutationCall('moveToPosition').args[0]).toEqual([77, 200])
	})

	it('holds Execute back and sends nothing after a position read fails', async () => {
		stageQuery(GantryClient, 'getPosition', { data: [11, 22], error: new Error('unreachable') })
		renderSubject()

		await userEvent.click(executeButton())

		expectHeldBack(executeButton(), "Can't read the gantry's position.")
		expect(mutationCalls()).toEqual([])
	})

	it('describes Execute with the busy reason while another motion call is in flight', async () => {
		render(InWidgetsProvider, { props: { component: [Subject, Home], props } })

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
			screen.getByRole('button', { name: 'MoveToPosition: 1 error, show details' })
		).toBeInTheDocument()
	})
})

describe('Gantry MoveToPosition widget in a 320 px pane', () => {
	it('says a move failed whole between Reset fields and Execute, until the next move', async () => {
		stageQuery(GantryClient, 'getPosition', { data: [11, 22] })
		await renderInPane(Subject)
		await userEvent.click(executeButton())
		await mutationCall('moveToPosition').reject(new Error('gantry refused to move'))

		await expect.poll(() => statusLine().textContent).toBe('Move failed')
		expect(statusLine()).toHaveClass('text-danger-dark')
		expect(isWholeOnRowOf(statusLine(), executeButton())).toBe(true)
		const reset = screen.getByRole('button', { name: 'Reset fields' })
		expect(statusLine().getBoundingClientRect().left).toBeGreaterThan(
			reset.getBoundingClientRect().right
		)

		await userEvent.click(executeButton())
		await expect.poll(() => statusLine().textContent).toBe('')
	})

	it('does not scroll horizontally with two axes', async () => {
		stageQuery(GantryClient, 'getPosition', { data: [11, 22] })

		const { pane, root } = await renderInPane(Subject)

		expect(screen.getAllByRole('spinbutton')).toHaveLength(4)
		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})

describe('Gantry MoveToPosition widget with the longest position', () => {
	it.each([
		{ width: 551, arrangement: 'lines up Position and Speed in one column', isStacked: true },
		{ width: 552, arrangement: 'puts Position and Speed on one row', isStacked: false },
	])('$arrangement in a $width px pane', async ({ width, isStacked }) => {
		await page.viewport(width + 80, 900)
		stageQuery(GantryClient, 'getPosition', { data: [150] })
		await renderInPane(Subject, { width })
		const position = screen.getByRole('spinbutton', { name: /^position/iu }).getBoundingClientRect()
		const speed = screen.getByRole('spinbutton', { name: /^speed/iu }).getBoundingClientRect()

		expect(Math.abs(position.left - speed.left) < 1, 'same left edge').toBe(isStacked)
		expect(Math.abs(position.top - speed.top) < 1, 'same row').toBe(!isStacked)
	})

	it.each([320, 551, 552])('cuts off no typed value in a %i px pane', async (width) => {
		await page.viewport(width + 80, 900)
		stageQuery(GantryClient, 'getPosition', { data: [-9999.99, 22] })
		await renderInPane(Subject, { width })
		const [input] = screen.getAllByRole('spinbutton', { name: /^position/iu })
		if (input === undefined) throw new Error('No Position input rendered')

		// The stepper takes its room from the value only while the field has focus.
		input.focus()

		await expect.poll(() => input.scrollWidth - input.clientWidth).toBeLessThanOrEqual(0)
	})
})

describe('Gantry MoveToPosition widget reset buttons', () => {
	function resetWidths() {
		return screen
			.getAllByRole('button', { name: /^reset axis/iu })
			.map((button) => Math.round(button.getBoundingClientRect().width))
	}

	function outerEdges() {
		return screen.getAllByRole('spinbutton').map((input) => {
			const row = input.closest('.field-row')?.getBoundingClientRect()
			return [row?.left, row?.right, row?.top]
		})
	}

	it('share the width of the longest live position', async () => {
		stageQuery(GantryClient, 'getPosition', { data: [1.5, 123.456, -1234.5] })

		await renderInPane(Subject)

		expect(new Set(resetWidths()).size).toBe(1)
	})

	it.each([320, 600])(
		'move no field in a %i px pane when a position gets longer',
		async (width) => {
			await page.viewport(width + 80, 900)
			stageQuery(GantryClient, 'getPosition', { data: [1.5, 2.5] })
			await renderInPane(Subject, { width })
			const [shortWidth = 0] = resetWidths()
			const before = outerEdges()

			stageQuery(GantryClient, 'getPosition', { data: [1.5, -1234.5] })
			flushSync()

			expect(resetWidths()[0]).toBeGreaterThan(shortWidth)
			expect(outerEdges()).toEqual(before)
		}
	)
})
