import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { ServoClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import {
	executeButton,
	statusLine,
	statusText,
} from '#lib/components/__tests__/fixtures/locators.js'
import {
	mutationArgs,
	mutationCall,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { userEvent as browserUserEvent } from 'vitest/browser'

import Subject from '../MoveToControl.svelte'
import MoveWidget from '../MoveWidget.svelte'
import { angleField, maxField } from './fixtures/servo-fields'

const PROPS = { partID: 'test-part', resourceName: 'test-servo' }
const MOVE_IN_FLIGHT_REASON = 'Wait for the move in flight to finish.'

function renderSubject(props: Partial<Parameters<typeof render<typeof Subject>>[1]> = {}) {
	render(InWidgetsProvider, {
		props: {
			component: Subject,
			props: { partID: 'test-part', resourceName: 'test-servo', ...props },
		},
	})
}

function slider() {
	const range = screen.getByRole('slider', { name: 'Move to' })
	if (!(range instanceof HTMLInputElement)) throw new Error('The slider is not an input')
	return range
}

function readout() {
	return screen.getByRole('spinbutton', { name: 'Move to' })
}

async function drag(value: number) {
	await fireEvent.input(slider(), { target: { value: String(value) } })
}

async function release() {
	await fireEvent.change(slider())
}

async function releaseAt(value: number) {
	await fireEvent.change(slider(), { target: { value: String(value) } })
}

function moveSettled() {
	return expect.poll(() => statusText()).toBe('')
}

async function moveInFlight() {
	await drag(140)
	await release()
}

async function renderWithMove() {
	render(InWidgetsProvider, {
		props: {
			component: [
				{ component: Subject, props: PROPS },
				{ component: MoveWidget, props: PROPS },
			],
			props: PROPS,
		},
	})

	await userEvent.clear(angleField())
	await userEvent.type(angleField(), '90{Tab}')
	await userEvent.click(executeButton())
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Servo Move to control', () => {
	beforeEach(() => {
		stageQuery(ServoClient, 'getPosition', { data: 45 })
	})

	it('draws the slider at the live position 45, up to the default Max of 180', () => {
		renderSubject()

		expect(slider().valueAsNumber).toBe(45)
		expect(slider().max, 'the default Max of 180').toBe('180')
	})

	it('names the failed read in the section error indicator', () => {
		stageQuery(ServoClient, 'getPosition', { error: new Error('servo position unavailable') })

		renderSubject()

		expect(
			screen.getByRole('button', { name: 'Move to: 1 error, show details' })
		).toBeInTheDocument()
	})

	it('names the failed Move in the section error indicator', async () => {
		renderSubject()
		await userEvent.click(screen.getByRole('button', { name: 'Move to 0°' }))

		await mutationCall('move').reject(new Error('servo refused to move'))

		expect(
			screen.getByRole('button', { name: 'Move to: 1 error, show details' })
		).toBeInTheDocument()
	})

	it('sends nothing while the thumb is dragged, and one Move on release', async () => {
		renderSubject()

		await drag(100)
		await drag(140)

		expect(mutationArgs()).toEqual([])
		expect(slider().valueAsNumber).toBe(140)

		await release()

		expect(mutationArgs()).toEqual([[140]])
	})

	it('shows Moving to 140° while the move is in flight', async () => {
		renderSubject()

		await moveInFlight()

		expect(statusLine()).toHaveTextContent('Moving to 140°')
		expect(statusLine()).not.toHaveClass('text-danger-dark')
	})

	it('returns the thumb to the live position when the move returns', async () => {
		renderSubject()
		await moveInFlight()

		await mutationCall('move').resolve()

		await moveSettled()
		expect(slider().valueAsNumber).toBe(45)
	})

	describe('while its own move is in flight', () => {
		it('keeps the thumb on the target when it is dragged', async () => {
			renderSubject()
			await moveInFlight()

			await drag(100)

			expect(slider().valueAsNumber).toBe(140)
		})

		it('sends nothing for a release', async () => {
			renderSubject()
			await moveInFlight()

			await releaseAt(100)

			expect(mutationArgs()).toEqual([[140]])
		})

		it('keeps the slider enabled, so focus stays on it', async () => {
			renderSubject()
			await moveInFlight()

			expect(slider()).toBeEnabled()
		})

		it('takes a drag and its release again once the move settles', async () => {
			renderSubject()
			await moveInFlight()
			await mutationCall('move').resolve()
			await moveSettled()

			await drag(100)
			await release()

			expect(mutationArgs()).toEqual([[140], [100]])
		})
	})

	it.each([
		{ typed: '45.6', sent: 46 },
		{ typed: '60', sent: 60 },
	])('sends a Move to $sent for $typed typed in the readout', async ({ typed, sent }) => {
		renderSubject()

		await fireEvent.change(readout(), { target: { value: typed } })

		expect(mutationArgs()).toEqual([[sent]])
	})

	it.each([
		{ released: 500, range: {}, expected: 180 },
		{ released: -20, range: {}, expected: 0 },
		{ released: 500, range: { minDegrees: 30, maxDegrees: 90 }, expected: 90 },
		{ released: 5, range: { minDegrees: 30, maxDegrees: 90 }, expected: 30 },
	])(
		'sends $expected for a release at $released with the range $range',
		async ({ released, range, expected }) => {
			renderSubject(range)

			await releaseAt(released)

			expect(mutationArgs()).toEqual([[expected]])
		}
	)

	it.each([
		{ typed: '500', sliderMax: '360' },
		{ typed: '90', sliderMax: '90' },
	])('moves the slider range to $sliderMax when Max is $typed', async ({ typed, sliderMax }) => {
		renderSubject()

		await userEvent.clear(maxField())
		await userEvent.type(maxField(), typed)
		await userEvent.tab()

		expect(slider().max).toBe(sliderMax)
	})

	it('removes the Max field when the host gives a maximum', () => {
		renderSubject({ minDegrees: 30, maxDegrees: 90 })

		expect(screen.queryByRole('spinbutton', { name: 'Max' })).not.toBeInTheDocument()
	})

	it('draws the slider across the configured range', () => {
		renderSubject({ minDegrees: 30, maxDegrees: 90 })

		expect(slider().min).toBe('30')
		expect(slider().max).toBe('90')
	})

	it('reads "Move to {min}°" and moves to the configured minimum', async () => {
		renderSubject({ minDegrees: 30 })

		expect(screen.queryByRole('button', { name: 'Move to 0°' })).not.toBeInTheDocument()
		await userEvent.click(screen.getByRole('button', { name: 'Move to 30°' }))

		expect(mutationArgs()).toEqual([[30]])
	})

	it('keeps the Max field when the host gives an invalid pair', () => {
		renderSubject({ minDegrees: 100, maxDegrees: 50 })

		expect(maxField()).toBeInTheDocument()
	})

	it('sends Move(0) from "Move to 0°"', async () => {
		renderSubject()

		await userEvent.click(screen.getByRole('button', { name: 'Move to 0°' }))

		expect(mutationArgs()).toEqual([[0]])
	})

	describe('stepping by keyboard', () => {
		it.each([
			{ presses: 1, expected: 46 },
			{ presses: 3, expected: 48 },
		])(
			'sends nothing while ArrowRight is down for $presses presses, and one Move to $expected on keyup',
			async ({ presses, expected }) => {
				renderSubject()
				slider().focus()

				await browserUserEvent.keyboard(`{ArrowRight>${presses}}`)

				expect(mutationArgs(), 'moves while the key is down').toEqual([])
				expect(slider().valueAsNumber, 'the thumb while the key is down').toBe(expected)

				await browserUserEvent.keyboard('{/ArrowRight}')

				expect(mutationArgs(), 'moves after keyup').toEqual([[expected]])
			}
		)
	})

	it('writes "Move failed" to the status line when a Move fails', async () => {
		renderSubject()
		await userEvent.click(screen.getByRole('button', { name: 'Move to 0°' }))

		await mutationCall('move').reject(new Error('servo refused to move'))

		await expect.poll(() => statusText()).toBe('Move failed')
		expect(statusLine()).toHaveClass('text-danger-dark')
	})

	it('clears "Move failed" from the status line when the next Move succeeds', async () => {
		renderSubject()
		await userEvent.click(screen.getByRole('button', { name: 'Move to 0°' }))
		await mutationCall('move').reject(new Error('servo refused to move'))
		await expect.poll(() => statusText()).toBe('Move failed')
		await userEvent.click(screen.getByRole('button', { name: 'Move to 0°' }))

		await mutationCall('move').resolve()

		await moveSettled()
		expect(statusText()).toBe('')
		expect(statusLine()).not.toHaveClass('text-danger-dark')
	})

	it('opens the Max error on the Max field and describes the field with it', async () => {
		renderSubject()

		await userEvent.clear(maxField())

		expect(maxField()).toBeInvalid()
		expect(await screen.findByRole('tooltip')).toHaveTextContent('Enter a Max from 1° to 360°.')
		expect(maxField()).toHaveAccessibleDescription(
			expect.stringContaining('Enter a Max from 1° to 360°.')
		)
	})

	it('shows the Max error when Max is under one above the minimum', async () => {
		renderSubject({ minDegrees: 30 })

		await userEvent.clear(maxField())
		await userEvent.type(maxField(), '30')

		expect(maxField()).toBeInvalid()
		expect(screen.getByRole('alert')).toHaveTextContent('Enter a Max from 31° to 360°.')
	})

	it('holds "Move to 0°" back while another move is in flight, and says to wait', async () => {
		renderSubject()
		await moveInFlight()

		const lowest = screen.getByRole('button', { name: 'Move to 0°' })

		expect(lowest).toBeDisabled()
		expect(lowest).not.toHaveAttribute('disabled')
		expect(lowest).toHaveAccessibleDescription('Wait for the move in flight to finish.')
	})

	describe("while another widget's move is in flight", () => {
		it('holds the slider back without the disabled attribute, and says to wait', async () => {
			await renderWithMove()

			expect(slider()).toHaveAttribute('aria-disabled', 'true')
			expect(slider()).not.toHaveAttribute('disabled')
			expect(slider()).toHaveAccessibleDescription(MOVE_IN_FLIGHT_REASON)
		})

		it('writes nothing when an arrow key is pressed on the held-back slider', async () => {
			await renderWithMove()
			slider().focus()

			await userEvent.keyboard('{ArrowRight}')

			expect(slider().valueAsNumber).toBe(45)
			expect(mutationArgs()).toEqual([[90]])
		})
	})

	it('empties Max on clear, and a lone minus keeps the last Max', async () => {
		renderSubject()

		await userEvent.clear(maxField())
		expect(maxField()).toHaveValue(null)
		expect(slider().max, 'the last Max').toBe('180')

		await userEvent.type(maxField(), '-')
		await userEvent.tab()

		expect(slider().max, 'the last Max').toBe('180')
	})
})
