import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { GripperClient, GripperProperties } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import { executeButton, statusLine } from '#lib/components/__tests__/fixtures/locators.js'
import {
	mutationCall,
	mutationMethods,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import OpenWidget from '../OpenWidget.svelte'
import Subject from '../SetPercentOpenWidget.svelte'
import { open } from './fixtures/gripper-buttons'

const BUSY_REASON = 'Wait for the gripper to finish moving.'
const UNSUPPORTED_HINT = 'This gripper does not support percent open.'

const props = { partID: 'test-part', resourceName: 'test-gripper' }

function renderSubject() {
	render(InWidgetsProvider, { props: { component: Subject, props } })
}

function stageSupport(percentOpenSupported: boolean) {
	stageQuery(GripperClient, 'getProperties', {
		data: new GripperProperties({ percentOpenSupported }),
	})
}

function percentField() {
	return screen.getByRole('spinbutton', { name: 'Percent open' })
}

async function enterPercent(text: string) {
	await userEvent.clear(percentField())
	await userEvent.type(percentField(), text)
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Gripper SetPercentOpen widget', () => {
	beforeEach(() => {
		stageSupport(true)
	})

	it.each([
		{ case: 'the gripper does not support percent open', stage: () => stageSupport(false) },
		{
			case: 'getProperties fails',
			stage: () =>
				stageQuery(GripperClient, 'getProperties', { error: new Error('unimplemented') }),
		},
	])('holds the field and Execute back with the unsupported hint when $case', ({ stage }) => {
		stage()

		renderSubject()

		expect(percentField()).toHaveAttribute('aria-disabled', 'true')
		expect(percentField()).toHaveAccessibleDescription(expect.stringContaining(UNSUPPORTED_HINT))
		expect(executeButton()).toBeDisabled()
		expect(executeButton()).toHaveAccessibleDescription(UNSUPPORTED_HINT)
	})

	it("shows the getProperties error in the section's indicator", () => {
		stageQuery(GripperClient, 'getProperties', { error: new Error('unimplemented') })

		renderSubject()

		expect(
			screen.getByRole('button', { name: 'SetPercentOpen: 1 error, show details' })
		).toBeInTheDocument()
	})

	it('sends the typed percent as a fraction on Execute', async () => {
		renderSubject()
		await enterPercent('42')

		await userEvent.click(executeButton())

		expect(mutationCall('setPercentOpen').args).toEqual([0.42])
		expect(statusLine()).toHaveTextContent('Moving to 42%')
		expect(statusLine()).not.toHaveClass('text-danger-dark')
	})

	it('holds Execute back with a reason until a percent is entered', () => {
		renderSubject()

		expect(executeButton()).toBeDisabled()
		expect(executeButton()).toHaveAccessibleDescription('Enter a percent open from 0 to 100.')
	})

	it('holds Execute back with a reason while Open is in flight', async () => {
		render(InWidgetsProvider, { props: { component: [Subject, OpenWidget], props } })
		await enterPercent('42')

		await fireEvent.click(open())

		expect(executeButton()).toBeDisabled()
		expect(executeButton()).not.toHaveAttribute('disabled')
		expect(executeButton()).toHaveAccessibleDescription(BUSY_REASON)
	})

	it('holds Open back while its call is in flight', async () => {
		render(InWidgetsProvider, { props: { component: [Subject, OpenWidget], props } })
		await enterPercent('42')

		await userEvent.click(executeButton())
		await fireEvent.click(open())

		expect(open()).toBeDisabled()
		expect(mutationMethods()).toEqual(['setPercentOpen'])
	})

	it('reads Set percent open failed when the call fails', async () => {
		renderSubject()
		await enterPercent('42')
		await userEvent.click(executeButton())

		await mutationCall('setPercentOpen').reject(new Error('gripper jammed'))

		await expect.poll(() => statusLine().textContent).toContain('Set percent open failed')
		expect(statusLine()).toHaveClass('text-danger-dark')
	})
})
