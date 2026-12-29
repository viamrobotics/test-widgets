import '../../../app.css'

import type { ComponentProps } from 'svelte'

import { fireEvent, render, screen, waitFor } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { FieldStates } from '@viamrobotics/prime-ui'
import { assertExists } from '#lib/assert.js'
import { tick } from 'svelte'
import { describe, expect, it, vi } from 'vitest'

import Host from './fixtures/FieldMessageHost.svelte'
import SliderHost from './fixtures/FieldMessageSliderHost.svelte'

const message = 'Enter a pin.'
const HINT = "The board's pin number."

const error = { message, state: FieldStates.Error }
const noMessage = { message: undefined, state: undefined }

const quietStates = [{ state: FieldStates.Warn }, { state: FieldStates.Info }]
const everyState = [{ state: FieldStates.Error }, ...quietStates]

function field() {
	return screen.getByRole('spinbutton', { name: 'Pin' })
}

function messageTooltipState() {
	const trigger = field().closest<HTMLElement>('[data-tooltip-trigger]')
	if (trigger === null) throw new Error('The field sits in no tooltip trigger')
	return trigger.dataset.state
}

async function renderFocused(props: ComponentProps<typeof Host> = {}) {
	const result = render(Host, props)
	field().focus()
	await tick()
	return result
}

/** The events a finger's tap fires, in the order a browser sends them. */
async function tap(target: HTMLElement) {
	const touch = { pointerType: 'touch', isPrimary: true }
	await fireEvent.pointerOver(target, touch)
	await fireEvent.pointerEnter(target, touch)
	await fireEvent.pointerDown(target, touch)
	await fireEvent.pointerUp(target, touch)
	await fireEvent.pointerOut(target, touch)
	await fireEvent.pointerLeave(target, touch)
	await fireEvent.mouseDown(target)
	target.focus()
	await fireEvent.mouseUp(target)
	await fireEvent.click(target)
}

function columnEdges(fieldName: string) {
	const label = screen.getByText(fieldName, { selector: 'label' })
	const row = label.closest('.field-row')
	const control = row?.lastElementChild
	if (!control) throw new Error(`${fieldName} has no control`)

	const controlBox = control.getBoundingClientRect()
	return {
		labelLeft: label.getBoundingClientRect().left,
		controlLeft: controlBox.left,
		controlRight: controlBox.right,
	}
}

/** Allows one pixel, because the tooltip is placed on whole pixels. */
async function expectCenteredUnder(tooltip: HTMLElement, edges: { left: number; right: number }) {
	await waitFor(() => {
		const { left, right } = tooltip.getBoundingClientRect()
		expect(Math.abs((left + right) / 2 - (edges.left + edges.right) / 2)).toBeLessThanOrEqual(1)
	})
}

function gridHeight() {
	return screen.getByTestId('grid').getBoundingClientRect().height
}

describe('FieldMessage', () => {
	describe('with no message', () => {
		it('opens nothing when the field takes focus', async () => {
			await renderFocused()

			expect(messageTooltipState()).toBe('closed')
		})

		it('leaves the field with its own description alone', () => {
			render(Host)

			expect(field()).toHaveAccessibleDescription(HINT)
		})
	})

	describe('opening', () => {
		it('opens an error at once when it arrives while the field has focus', async () => {
			const { rerender } = await renderFocused()

			await rerender(error)

			expect(messageTooltipState()).toBe('instant-open')
			expect(await screen.findByRole('tooltip')).toHaveTextContent(message)
		})

		it('opens when a focused field goes from a warning to an error', async () => {
			const { rerender } = await renderFocused()
			await rerender({ message: 'The pin moved.', state: FieldStates.Warn })

			await rerender(error)

			expect(messageTooltipState()).toBe('instant-open')
		})

		it.each(quietStates)('keeps a $state closed when it arrives on focus', async ({ state }) => {
			const { rerender } = await renderFocused()

			await rerender({ message, state })

			expect(messageTooltipState()).toBe('closed')
		})

		it('keeps an error closed when it arrives while focus is elsewhere', async () => {
			const { rerender } = render(Host)

			await rerender(error)

			expect(messageTooltipState()).toBe('closed')
		})

		it('keeps an error that is there at mount closed', async () => {
			render(Host, error)
			await tick()

			expect(messageTooltipState()).toBe('closed')
		})

		it.each(everyState)('opens a $state when the field takes focus', async ({ state }) => {
			render(Host, { message, state })

			await fireEvent.focusIn(field())

			expect(await screen.findByRole('tooltip')).toHaveTextContent(message)
		})

		it('opens on hover', async () => {
			render(Host, { message, state: FieldStates.Warn })

			await userEvent.hover(field())

			expect(await screen.findByRole('tooltip')).toHaveTextContent(message)
		})

		it.each(everyState)('opens a $state on a tap', async ({ state }) => {
			render(Host, { message, state })

			await tap(field())

			expect(await screen.findByRole('tooltip')).toHaveTextContent(message)
		})

		it('closes once a tapped field loses focus', async () => {
			render(Host, { message, state: FieldStates.Warn })
			await tap(field())
			await screen.findByRole('tooltip')

			field().blur()
			await tick()

			expect(messageTooltipState()).toBe('closed')
		})

		it('opens nothing on a tap with no message', async () => {
			render(Host)

			await tap(field())

			expect(messageTooltipState()).toBe('closed')
		})

		it('opens below the field', async () => {
			render(Host, error)

			await fireEvent.focusIn(field())
			const tooltip = await screen.findByRole('tooltip')

			await vi.waitFor(() => {
				expect(tooltip.getBoundingClientRect().top).toBeGreaterThanOrEqual(
					field().getBoundingClientRect().bottom
				)
			})
		})

		it.each([
			{ place: 'in a field-grid', isInGrid: true },
			{ place: 'outside a field-grid', isInGrid: false },
		])(
			'centers the message under the control and its reset button $place',
			async ({ isInGrid }) => {
				await renderFocused({ ...error, isInGrid })

				const tooltip = await screen.findByRole('tooltip')

				const { controlLeft, controlRight } = columnEdges('Pin')
				await expectCenteredUnder(tooltip, { left: controlLeft, right: controlRight })
			}
		)

		it("centers the message under a slider's number input, not under the slider", async () => {
			render(SliderHost, { message })
			const input = screen.getByRole('spinbutton', { name: 'Power' })
			await userEvent.hover(input)

			const tooltip = await screen.findByRole('tooltip')

			const frame = input.parentElement?.getBoundingClientRect()
			assertExists(frame, 'The number input has no frame')
			await expectCenteredUnder(tooltip, frame)
		})

		it('centers the message under a field with its label inside', async () => {
			await renderFocused({ ...error, labelPlacement: 'inset' })

			const tooltip = await screen.findByRole('tooltip')

			const box = field().closest('[data-tooltip-trigger]')?.getBoundingClientRect()
			assertExists(box, 'The field sits in no tooltip trigger')
			await expectCenteredUnder(tooltip, box)
		})

		it.each(everyState)('keeps an open $state open through a click', async ({ state }) => {
			render(Host, { message, state })
			await userEvent.hover(field())
			await screen.findByRole('tooltip')

			await userEvent.click(field())

			expect(messageTooltipState()).not.toBe('closed')
		})

		it('stays closed when the user types after Escape', async () => {
			await renderFocused(error)
			await screen.findByRole('tooltip')
			await userEvent.keyboard('{Escape}')

			await userEvent.keyboard('5')

			expect(messageTooltipState()).toBe('closed')
		})

		it('closes when the message goes', async () => {
			const { rerender } = await renderFocused()
			await rerender(error)

			await rerender(noMessage)

			expect(messageTooltipState()).toBe('closed')
		})

		it('stays closed after Escape until the field turns invalid again', async () => {
			const { rerender } = await renderFocused()
			await rerender(error)
			await screen.findByRole('tooltip')

			await userEvent.keyboard('{Escape}')
			await rerender({ message: 'Enter a pin of 1 or more.' })
			expect(messageTooltipState(), 'after Escape').toBe('closed')

			await rerender(noMessage)
			await rerender(error)
			expect(messageTooltipState(), 'invalid again').toBe('instant-open')
		})
	})

	describe('beside a button with its own tooltip', () => {
		it.each([{ name: 'Reset Pin' }, { name: 'About Pin' }])(
			'steps aside while $name has focus',
			async ({ name }) => {
				await renderFocused(error)
				expect(messageTooltipState(), 'on the field').toBe('instant-open')

				screen.getByRole('button', { name }).focus()
				await tick()

				expect(messageTooltipState(), 'on the button').toBe('closed')
			}
		)

		it('steps aside while the pointer is on it', async () => {
			await renderFocused(error)

			await userEvent.hover(screen.getByRole('button', { name: 'Reset Pin' }))

			expect(messageTooltipState()).toBe('closed')
		})

		it('stays closed when the button is tapped', async () => {
			render(Host, { message, state: FieldStates.Warn })

			await tap(screen.getByRole('button', { name: 'Reset Pin' }))

			expect(messageTooltipState()).toBe('closed')
		})
	})

	describe('for a screen reader', () => {
		it('announces an error as an alert', async () => {
			const { rerender } = render(Host)

			await rerender(error)

			expect(screen.getByRole('alert')).toHaveTextContent(message)
		})

		it('keeps the same alert as the tooltip opens and closes, so it is announced once', async () => {
			const { rerender } = await renderFocused()
			await rerender(error)
			const alert = screen.getByRole('alert')
			await screen.findByRole('tooltip')

			await fireEvent.focusOut(field())

			expect(messageTooltipState()).toBe('closed')
			expect(screen.getByRole('alert')).toBe(alert)
		})

		it('replaces a warning with a new alert when it becomes an error', async () => {
			const { rerender } = render(Host, { message, state: FieldStates.Warn })
			const warning = screen.getByText(message)

			await rerender(error)

			expect(screen.getByRole('alert')).not.toBe(warning)
		})

		it.each(quietStates)('gives a $state no alert', ({ state }) => {
			render(Host, { message, state })

			expect(screen.queryByRole('alert')).not.toBeInTheDocument()
		})

		it.each(everyState)('reads a $state once, tooltip closed and open', async ({ state }) => {
			render(Host, { message, state })
			expect(field(), 'closed').toHaveAccessibleDescription(`${message} ${HINT}`)

			await fireEvent.focusIn(field())
			await screen.findByRole('tooltip')

			expect(field(), 'open').toHaveAccessibleDescription(`${message} ${HINT}`)
		})

		it("joins the message with the field's own description", () => {
			render(Host, error)

			expect(field()).toHaveAccessibleDescription(`${message} ${HINT}`)
		})
	})

	describe('in a field-grid', () => {
		it.each([noMessage, error])('lines up with its neighbor, message: $message', async (props) => {
			render(Host, props)
			await document.fonts.ready

			expect(columnEdges('Pin')).toEqual(columnEdges('Neighbor with a long label'))
		})

		it('keeps its height as a message arrives and goes', async () => {
			const { rerender } = await renderFocused()
			await document.fonts.ready
			const height = gridHeight()

			await rerender(error)
			await screen.findByRole('tooltip')
			expect(gridHeight(), 'with the message').toBe(height)

			await rerender(noMessage)
			expect(gridHeight(), 'without it again').toBe(height)
		})
	})
})
