import { fireEvent, render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { GripperClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import { expectHeldBack } from '#lib/components/__tests__/fixtures/expect-held-back.js'
import { executeButton } from '#lib/components/__tests__/fixtures/locators.js'
import {
	mutationCall,
	mutationCalls,
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { tick } from 'svelte'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../GoToInputsWidget.svelte'

const BUSY_REASON = 'Wait for the gripper to finish moving.'

const DRIFT_MESSAGE = 'Gripper moved 0.32 since you edited Input 0.'

function renderSubject() {
	render(InWidgetsProvider, {
		props: { component: Subject, props: { partID: 'test-part', resourceName: 'test-gripper' } },
	})
}

function field(index: number) {
	return screen.getByRole('spinbutton', { name: `Input ${index}` })
}

function emptyField(index: number) {
	return fireEvent.input(field(index), { target: { value: '' } })
}

async function driftInput0() {
	await fireEvent.input(field(0), { target: { value: '0.9' } })
	stageQuery(GripperClient, 'getCurrentInputs', { data: [0.3, 0.38] })
	await tick()
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Gripper GoToInputs widget', () => {
	beforeEach(async () => {
		await vi.waitFor(() => {
			expect(screen.queryAllByRole('tooltip')).toHaveLength(0)
		})

		stageQuery(GripperClient, 'getCurrentInputs', { data: [0.62, 0.38] })
	})

	it('draws one field per input, each reading the live value', () => {
		renderSubject()

		expect(field(0)).toHaveValue(0.62)
		expect(field(1)).toHaveValue(0.38)
		expect(screen.getByRole('button', { name: /Reset Input 0/u })).toHaveAttribute(
			'aria-disabled',
			'true'
		)

		expect(screen.getByRole('button', { name: /Reset Input 1/u })).toHaveAttribute(
			'aria-disabled',
			'true'
		)
	})

	it('holds Execute back and sends nothing when a read fails after an earlier one', async () => {
		stageQuery(GripperClient, 'getCurrentInputs', {
			data: [0.62, 0.38],
			error: new Error('gripper unreachable'),
		})
		renderSubject()

		await userEvent.click(executeButton())

		expectHeldBack(executeButton(), "Can't read the gripper's inputs.")
		expect(mutationCalls()).toEqual([])
	})

	it.each([
		{ read: 'fails', stage: { error: new Error('gripper unreachable') } },
		{ read: 'returns no inputs', stage: { data: [] } },
	])('reads - and draws no fields when the read $read', ({ stage }) => {
		stageQuery(GripperClient, 'getCurrentInputs', stage)

		renderSubject()

		expect(within(screen.getByRole('group', { name: 'Inputs' })).getByText('-')).toBeInTheDocument()
		expect(screen.queryAllByRole('spinbutton')).toEqual([])
	})

	it('names the drift message as the description of its field', async () => {
		renderSubject()
		expect(field(0)).not.toHaveAttribute('aria-describedby')

		await driftInput0()

		expect(field(0)).toHaveAccessibleDescription(DRIFT_MESSAGE)
		expect(field(1)).not.toHaveAttribute('aria-describedby')
	})

	it('marks an emptied field invalid', async () => {
		renderSubject()
		expect(field(1)).toBeValid()

		await emptyField(1)

		expect(field(1)).toBeInvalid()
	})

	it('polls getCurrentInputs for the input count', () => {
		renderSubject()

		expect(queryRequest('getCurrentInputs').options.refetchInterval).toBe(500)
	})

	it('sends goToInputs with the live values when nothing is edited', async () => {
		renderSubject()

		await fireEvent.click(executeButton())

		expect(mutationCalls()).toHaveLength(1)
		expect(mutationCall('goToInputs').args).toEqual([[0.62, 0.38]])
	})

	it('sends an edited value with the live value of the other input', async () => {
		renderSubject()

		await fireEvent.input(field(0), { target: { value: '0.8' } })
		await fireEvent.click(executeButton())

		expect(mutationCall('goToInputs').args).toEqual([[0.8, 0.38]])
	})

	it('shows the reset button for an edited field', async () => {
		renderSubject()

		await fireEvent.input(field(0), { target: { value: '0.8' } })

		expect(screen.getByRole('button', { name: /Reset Input 0/u })).toBeVisible()
	})

	it('keeps the live value on the reset button as the gripper moves', async () => {
		renderSubject()
		await driftInput0()

		expect(field(0)).toHaveValue(0.9)
		const reset = screen.getByRole('button', { name: /Reset Input 0/u })
		expect(within(reset).getByText('0.30')).toBeVisible()
	})

	it('restores the live value without sending', async () => {
		renderSubject()

		await fireEvent.input(field(0), { target: { value: '0.8' } })
		await fireEvent.click(screen.getByRole('button', { name: /Reset Input 0/u }))

		expect(field(0)).toHaveValue(0.62)
		expect(mutationCalls()).toEqual([])
	})

	it('clears the drift warning when the field is reset', async () => {
		renderSubject()
		await driftInput0()

		await fireEvent.click(screen.getByRole('button', { name: /Reset Input 0/u }))

		expect(field(0)).not.toHaveAttribute('aria-describedby')
	})

	it('holds an empty field back from Execute', async () => {
		renderSubject()

		await emptyField(0)
		await fireEvent.click(executeButton())

		expect(mutationCalls()).toEqual([])
	})

	it('describes the empty field with what to enter', async () => {
		renderSubject()

		await emptyField(1)

		expect(field(1)).toHaveAccessibleDescription('Enter a value for Input 1 to execute.')
	})

	it('holds Execute back with the reason while a field is empty', async () => {
		renderSubject()
		expect(executeButton()).toBeEnabled()

		await emptyField(1)

		expect(executeButton()).toBeDisabled()
		expect(executeButton()).not.toHaveAttribute('disabled')
		expect(executeButton()).toHaveAccessibleDescription('Enter a value for Input 1 to execute.')
	})

	it('names the first empty field when two are empty', async () => {
		renderSubject()

		await emptyField(1)
		await emptyField(0)

		expect(field(0)).toHaveAccessibleDescription('Enter a value for Input 0 to execute.')
		expect(executeButton()).toHaveAccessibleDescription('Enter a value for Input 0 to execute.')
	})

	it('holds Execute back and says why while goToInputs is in flight', async () => {
		renderSubject()

		await fireEvent.click(executeButton())
		await fireEvent.click(executeButton())

		expect(mutationCalls()).toHaveLength(1)
		expect(executeButton()).toBeDisabled()
		expect(executeButton()).not.toHaveAttribute('disabled')
		expect(executeButton()).not.toHaveAttribute('aria-busy')
		expect(executeButton()).toHaveAccessibleDescription(BUSY_REASON)
	})

	it('lets Execute send again once goToInputs settles', async () => {
		renderSubject()
		await fireEvent.click(executeButton())

		await mutationCall('goToInputs').resolve()

		expect(executeButton()).toBeEnabled()
	})

	it('lets Execute send again once goToInputs fails', async () => {
		renderSubject()
		await fireEvent.click(executeButton())

		await mutationCall('goToInputs').reject(new Error('gripper refused goToInputs'))

		expect(executeButton()).toBeEnabled()
	})

	it('steps a cleared field up from zero when it is focused again', async () => {
		renderSubject()
		await userEvent.clear(field(0))
		await userEvent.tab()

		field(0).focus()
		await userEvent.keyboard('{ArrowUp}')

		expect(field(0)).toHaveValue(0.01)
	})

	it('shows the drift message in one tooltip when the drifted field takes focus', async () => {
		renderSubject()
		await driftInput0()

		await fireEvent.focusIn(field(0))

		const tooltips = await screen.findAllByRole('tooltip')
		expect(tooltips).toHaveLength(1)
		expect(tooltips[0]).toHaveTextContent(DRIFT_MESSAGE)
	})

	it('shows what to enter at once when the focused field is emptied', async () => {
		renderSubject()

		await userEvent.clear(field(1))

		expect(await screen.findByRole('tooltip')).toHaveTextContent(
			'Enter a value for Input 1 to execute.'
		)
	})

	it('opens only the reset tooltip when the reset button takes focus during drift', async () => {
		renderSubject()
		await driftInput0()

		await fireEvent.focusIn(screen.getByRole('button', { name: /Reset Input 0/u }))

		const tooltips = await screen.findAllByRole('tooltip')
		expect(tooltips).toHaveLength(1)
		expect(tooltips[0]).toHaveTextContent('Reset Input 0 to 0.30')
	})

	it('opens only the reset tooltip when the pointer enters the reset button during drift', async () => {
		renderSubject()
		await driftInput0()
		await fireEvent.focusIn(field(0))
		await screen.findByRole('tooltip')

		await userEvent.hover(screen.getByRole('button', { name: /Reset Input 0/u }))

		await vi.waitFor(() => {
			const tooltips = screen.getAllByRole('tooltip')
			expect(tooltips).toHaveLength(1)
			expect(tooltips[0]).toHaveTextContent('Reset Input 0 to 0.30')
		})
	})

	it("shows the goToInputs error in the section's error indicator", async () => {
		renderSubject()
		await fireEvent.click(executeButton())
		await mutationCall('goToInputs').reject(new Error('gripper refused goToInputs'))

		await fireEvent.click(screen.getByRole('button', { name: 'GoToInputs: 1 error, show details' }))

		expect(screen.getByText(/gripper refused goToInputs/iu)).toBeInTheDocument()
	})
})

describe('Gripper GoToInputs widget in a 320 px pane', () => {
	it('does not scroll horizontally with three long inputs', async () => {
		stageQuery(GripperClient, 'getCurrentInputs', {
			data: [-1234567.891, 9876543.21, -0.000123],
		})

		const { pane, root } = await renderInPane(Subject)

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
