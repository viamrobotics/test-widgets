import { screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { Duration, PowerMode } from '@viamrobotics/sdk'
import {
	mutationCall,
	mutationCalls,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Subject from '../SetPowerModeWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const DURATION_MESSAGE = 'Enter a duration of 0 seconds or more.'
const BUSY_MESSAGE = 'Wait for the power mode call in flight to finish.'
const WARNING = 'The board may stop answering until it wakes.'
const ERROR_INDICATOR = 'SetPowerMode: 1 error, copy to clipboard'

const renderSubject = () => renderInPane(Subject, { resourceName: 'test-board' })

const chooseMode = async (name: string) => {
	await userEvent.click(screen.getByRole('combobox', { name: 'Power mode' }))
	await userEvent.click(await screen.findByRole('option', { name }))
}

const durationField = () => screen.getByRole('spinbutton', { name: /duration/iu })

const executeButton = () => screen.getByRole('button', { name: /execute/iu })

const pressExecute = () => userEvent.click(executeButton())

const sentArguments = () => mutationCall('setPowerMode').args

describe('Board SetPowerMode widget', () => {
	it('sends Unspecified when it is chosen', async () => {
		await renderSubject()

		await chooseMode('Unspecified')
		await pressExecute()

		expect(sentArguments()).toEqual([PowerMode.UNSPECIFIED])
	})

	it.each([
		{
			title: 'Normal with a whole-second duration',
			mode: 'Normal',
			typed: '30',
			expected: [PowerMode.NORMAL, new Duration({ seconds: 30n, nanos: 0 })],
		},
		{
			title: 'Normal with a fraction of a second as nanos',
			mode: 'Normal',
			typed: '1.5',
			expected: [PowerMode.NORMAL, new Duration({ seconds: 1n, nanos: 500_000_000 })],
		},
		{
			title: 'Normal with a duration that rounds up into the next second',
			mode: 'Normal',
			typed: '1.9999999996',
			expected: [PowerMode.NORMAL, new Duration({ seconds: 2n, nanos: 0 })],
		},
		{
			title: 'Offline deep with a duration in seconds',
			mode: 'Offline deep',
			typed: '30',
			expected: [PowerMode.OFFLINE_DEEP, new Duration({ seconds: 30n, nanos: 0 })],
		},
		{
			title: 'the default Normal mode with no duration',
			mode: 'Normal',
			typed: '',
			expected: [PowerMode.NORMAL],
		},
		{
			title: 'Offline deep with no duration',
			mode: 'Offline deep',
			typed: '',
			expected: [PowerMode.OFFLINE_DEEP],
		},
	])('sends $title', async ({ mode, typed, expected }) => {
		await renderSubject()
		if (mode !== 'Normal') await chooseMode(mode)
		if (typed !== '') await userEvent.type(durationField(), typed)

		await pressExecute()

		expect(sentArguments()).toEqual(expected)
	})

	it('sends no duration after a typed duration is cleared', async () => {
		await renderSubject()
		await userEvent.type(durationField(), '30')
		await userEvent.clear(durationField())

		await pressExecute()

		expect(sentArguments()).toEqual([PowerMode.NORMAL])
	})

	it('shows the warning for Offline deep and none for Normal', async () => {
		await renderSubject()
		expect(screen.queryByText(WARNING)).not.toBeInTheDocument()

		await chooseMode('Offline deep')

		expect(screen.getByText(WARNING)).toBeInTheDocument()
	})

	it('holds back Execute for a negative duration', async () => {
		await renderSubject()

		await chooseMode('Offline deep')
		await userEvent.type(durationField(), '-5')
		await pressExecute()

		expect(executeButton()).toBeDisabled()
		expect(mutationCalls()).toHaveLength(0)
	})

	it('holds back Execute for a negative duration while Normal is selected', async () => {
		await renderSubject()
		await userEvent.type(durationField(), '-5')

		await pressExecute()

		const execute = executeButton()
		expect(execute).toBeDisabled()
		expect(execute).not.toHaveAttribute('disabled')
		expect(execute).toHaveAccessibleDescription(DURATION_MESSAGE)
		expect(mutationCalls()).toHaveLength(0)
	})

	it('names the duration message from the field and Execute', async () => {
		await renderSubject()

		await chooseMode('Offline deep')
		const field = durationField()
		expect(screen.queryByText(DURATION_MESSAGE)).not.toBeInTheDocument()
		await userEvent.type(field, '-5')

		expect(screen.getByText(DURATION_MESSAGE)).toBeVisible()
		expect(field).toHaveAccessibleDescription(expect.stringContaining(DURATION_MESSAGE))
		expect(executeButton()).toHaveAccessibleDescription(DURATION_MESSAGE)
	})

	it('holds Execute back while a send is in flight and drops a second press', async () => {
		await renderSubject()
		await pressExecute()

		await pressExecute()

		const execute = executeButton()
		expect(execute).toBeDisabled()
		expect(execute).not.toHaveAttribute('disabled')
		expect(execute).not.toHaveAttribute('aria-busy')
		expect(execute).toHaveAccessibleDescription(BUSY_MESSAGE)
		expect(mutationCalls()).toHaveLength(1)
	})

	it('releases Execute once the send settles', async () => {
		await renderSubject()
		await pressExecute()

		await mutationCall('setPowerMode').resolve()

		expect(executeButton()).not.toHaveAccessibleDescription(BUSY_MESSAGE)
	})

	it("shows a failed send in the section's error indicator", async () => {
		await renderSubject()
		await pressExecute()

		await mutationCall('setPowerMode').reject(new Error('board refused to sleep'))

		expect(screen.getByRole('button', { name: ERROR_INDICATOR })).toBeInTheDocument()
	})
})

describe('Board SetPowerMode widget in a 320 px pane', () => {
	it('does not scroll horizontally with the warning, the duration message, and a send error', async () => {
		const { pane, root } = await renderSubject()
		await chooseMode('Offline deep')
		await userEvent.type(durationField(), '30')
		await pressExecute()
		await mutationCall('setPowerMode').reject(new Error('board refused to sleep'))
		await userEvent.clear(durationField())
		await userEvent.type(durationField(), '-5')
		await screen.findByText(DURATION_MESSAGE)
		await screen.findByRole('button', { name: ERROR_INDICATOR })

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
