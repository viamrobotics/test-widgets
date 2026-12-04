import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { MotorClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/__fixtures__/InWidgetsProvider.svelte'
import {
	mutationCall,
	mutationCalls,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { tick } from 'svelte'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Subject from '../ResetZeroPositionWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const UNSUPPORTED_MESSAGE = 'This motor does not report its position.'
const EMPTY_OFFSET_MESSAGE = 'Enter an offset in revolutions.'

const renderSubject = () =>
	render(InWidgetsProvider, {
		props: { component: Subject, props: { partID: 'test-part', resourceName: 'test-motor' } },
	})

const resetZeroButton = () => screen.getByRole('button', { name: 'Reset zero' })

describe('Motor ResetZeroPosition widget', () => {
	beforeEach(() => {
		stageQuery(MotorClient, 'getProperties', { data: { positionReporting: true } })
	})

	it('renders the ResetZeroPosition section heading', () => {
		renderSubject()

		expect(screen.getByRole('heading', { name: 'ResetZeroPosition' })).toBeInTheDocument()
	})

	it('calls the resetZeroPosition mutation with the offset when Reset zero is pressed', async () => {
		renderSubject()

		const numericInput = screen.getByRole('spinbutton')
		await userEvent.clear(numericInput)
		await userEvent.type(numericInput, '2.5')
		await userEvent.click(resetZeroButton())

		expect(mutationCall('resetZeroPosition').args).toEqual([2.5])
	})

	it('holds Reset zero back with a reason when the properties read failed', async () => {
		stageQuery(MotorClient, 'getProperties', { error: new Error('motor unreachable') })
		renderSubject()

		expect(resetZeroButton()).toHaveAttribute('aria-disabled', 'true')
		expect(resetZeroButton()).toHaveAccessibleDescription("The motor's properties have not loaded.")
		await userEvent.click(resetZeroButton())
		expect(mutationCalls().filter((call) => call.method === 'resetZeroPosition')).toHaveLength(0)
	})

	it('sends the default offset of zero', async () => {
		renderSubject()

		await userEvent.click(resetZeroButton())

		expect(mutationCall('resetZeroPosition').args).toEqual([0])
	})

	it('surfaces a failed reset in the section error indicator', async () => {
		renderSubject()
		await userEvent.click(resetZeroButton())

		await mutationCall('resetZeroPosition').reject(new Error('motor refused to reset'))

		expect(
			screen.getByRole('button', { name: 'ResetZeroPosition: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})

	it('sends nothing when Reset zero is pressed after the properties read failed', async () => {
		stageQuery(MotorClient, 'getProperties', { error: new Error('properties unavailable') })
		renderSubject()

		await userEvent.click(resetZeroButton())

		expect(mutationCalls()).toHaveLength(0)
	})

	it('shows no hint or reason while Reset zero is ready', () => {
		renderSubject()

		expect(screen.queryByText(EMPTY_OFFSET_MESSAGE)).not.toBeInTheDocument()
		expect(screen.queryByText(UNSUPPORTED_MESSAGE)).not.toBeInTheDocument()
		expect(resetZeroButton()).not.toHaveAccessibleDescription()
	})

	describe('while the field is empty', () => {
		beforeEach(async () => {
			renderSubject()
			await userEvent.clear(screen.getByRole('spinbutton'))
		})

		it('holds back Reset zero without a native disabled attribute', () => {
			expect(resetZeroButton()).toHaveAttribute('aria-disabled', 'true')
			expect(resetZeroButton()).not.toHaveAttribute('disabled')
		})

		it('sends nothing when Reset zero is pressed', async () => {
			await userEvent.click(resetZeroButton())

			expect(mutationCalls()).toHaveLength(0)
		})

		it('shows the reason in visible text', () => {
			expect(screen.getByText(EMPTY_OFFSET_MESSAGE)).toBeVisible()
		})

		it('marks the field invalid', () => {
			expect(screen.getByRole('spinbutton')).toBeInvalid()
		})

		it('describes the field by the reason', () => {
			expect(screen.getByRole('spinbutton')).toHaveAccessibleDescription(
				expect.stringContaining(EMPTY_OFFSET_MESSAGE)
			)
		})

		it('describes Reset zero by the reason', () => {
			expect(resetZeroButton()).toHaveAccessibleDescription(EMPTY_OFFSET_MESSAGE)
		})
	})

	describe('when the motor does not report its position', () => {
		beforeEach(() => {
			stageQuery(MotorClient, 'getProperties', { data: { positionReporting: false } })
			renderSubject()
		})

		it('holds the field back without a native disabled attribute', () => {
			const field = screen.getByRole('spinbutton')

			expect(field).not.toHaveAttribute('disabled')
			expect(field).toHaveAttribute('readonly')
			expect(field).toHaveAttribute('aria-disabled', 'true')
			expect(field).toHaveAccessibleDescription(expect.stringContaining(UNSUPPORTED_MESSAGE))
		})

		it('changes nothing when a value is typed or stepped in the field', async () => {
			const field = screen.getByRole('spinbutton')

			await userEvent.type(field, '5')
			await userEvent.type(field, '{ArrowUp}')

			expect(field).toHaveValue(0)
		})

		it('holds back Reset zero without a native disabled attribute', () => {
			expect(resetZeroButton()).toHaveAttribute('aria-disabled', 'true')
			expect(resetZeroButton()).not.toHaveAttribute('disabled')
		})

		it('shows the reason in visible text', () => {
			expect(screen.getByText(UNSUPPORTED_MESSAGE)).toBeVisible()
		})

		it('describes the field by the reason', () => {
			expect(screen.getByRole('spinbutton')).toHaveAccessibleDescription(
				expect.stringContaining(UNSUPPORTED_MESSAGE)
			)
		})

		it('describes Reset zero by the reason', () => {
			expect(resetZeroButton()).toHaveAccessibleDescription(UNSUPPORTED_MESSAGE)
		})
	})

	describe('while a motion call is in flight', () => {
		beforeEach(async () => {
			renderSubject()
			await userEvent.click(resetZeroButton())
			await tick()
		})

		it('says why Reset zero is held back, on focus', () => {
			resetZeroButton().focus()

			expect(resetZeroButton()).toHaveAccessibleDescription(
				'Wait for the motor move in flight to finish.'
			)
		})

		it('sends no second call when Reset zero is pressed again', async () => {
			await userEvent.click(resetZeroButton())

			expect(mutationCalls()).toHaveLength(1)
		})
	})
})

describe('Motor ResetZeroPosition widget in a 320 px pane', () => {
	beforeEach(() => {
		stageQuery(MotorClient, 'getProperties', { data: { positionReporting: false } })
	})

	it('fits the field, the button and the unsupported reason without scrolling', async () => {
		const { pane, root } = await renderInPane(Subject)

		expect(screen.getByText(UNSUPPORTED_MESSAGE)).toBeVisible()
		expect(root.scrollWidth, 'widget root at the 320 px pane floor').toBeLessThanOrEqual(
			root.clientWidth
		)
		expect(pane.scrollWidth, 'pane at the 320 px pane floor').toBeLessThanOrEqual(pane.clientWidth)
	})
})
