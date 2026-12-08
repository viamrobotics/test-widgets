import { fireEvent, render } from '@testing-library/svelte'
import { GripperClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import { executeButton, stopButton } from '#lib/components/__tests__/fixtures/locators.js'
import {
	mutationCall,
	mutationMethods,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import GoToInputsWidget from '../GoToInputsWidget.svelte'
import GrabWidget from '../GrabWidget.svelte'
import OpenWidget from '../OpenWidget.svelte'
import StopWidget from '../StopWidget.svelte'
import { grab, open } from './fixtures/gripper-buttons'

const props = { partID: 'test-part', resourceName: 'test-gripper' }

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Gripper widgets sharing one WidgetsProvider', () => {
	beforeEach(() => {
		stageQuery(GripperClient, 'getCurrentInputs', { data: [0.5] })
	})

	it('holds Open and Grab back while Open is in flight', async () => {
		render(InWidgetsProvider, {
			props: { component: [OpenWidget, GrabWidget, StopWidget], props },
		})

		expect(grab()).toBeEnabled()

		await fireEvent.click(open())

		expect(grab()).toBeDisabled()
		expect(open()).toBeDisabled()
	})

	it('sends Stop while Open is in flight', async () => {
		render(InWidgetsProvider, {
			props: { component: [OpenWidget, GrabWidget, StopWidget], props },
		})

		await fireEvent.click(open())
		expect(stopButton()).toBeEnabled()

		await fireEvent.click(stopButton())

		expect(mutationMethods()).toEqual(['open', 'stop'])
	})

	it('enables Grab again once Open settles', async () => {
		render(InWidgetsProvider, { props: { component: [OpenWidget, GrabWidget], props } })
		await fireEvent.click(open())
		expect(grab()).toBeDisabled()

		await mutationCall('open').resolve()

		expect(grab()).toBeEnabled()
	})

	it('holds Open and Grab back while GoToInputs is in flight', async () => {
		render(InWidgetsProvider, {
			props: { component: [OpenWidget, GrabWidget, GoToInputsWidget], props },
		})

		await fireEvent.click(executeButton())

		expect(open()).toBeDisabled()
		expect(grab()).toBeDisabled()
		expect(mutationCall('goToInputs').args).toEqual([[0.5]])
	})

	it('holds Open and Execute back while Grab is in flight', async () => {
		render(InWidgetsProvider, {
			props: { component: [OpenWidget, GrabWidget, GoToInputsWidget], props },
		})

		await fireEvent.click(grab())

		expect(open()).toBeDisabled()
		expect(executeButton()).toBeDisabled()
	})

	it('sends nothing from Execute while Open is in flight', async () => {
		render(InWidgetsProvider, {
			props: { component: [OpenWidget, GoToInputsWidget], props },
		})

		await fireEvent.click(open())
		expect(executeButton()).toBeDisabled()

		await fireEvent.click(executeButton())

		expect(mutationMethods()).toEqual(['open'])
	})

	it.each([
		{ other: 'a different resourceName', partID: 'test-part', resourceName: 'other-gripper' },
		{ other: 'a different partID', partID: 'other-part', resourceName: 'test-gripper' },
	])('does not hold back a gripper with $other', async ({ partID, resourceName }) => {
		render(InWidgetsProvider, {
			props: {
				component: [
					{ component: GrabWidget, props },
					{ component: OpenWidget, props: { partID, resourceName } },
				],
				props,
			},
		})

		await fireEvent.click(grab())

		expect(open()).toBeEnabled()
	})
})
