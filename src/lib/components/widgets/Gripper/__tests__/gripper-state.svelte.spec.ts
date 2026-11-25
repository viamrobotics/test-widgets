import { fireEvent, render, screen } from '@testing-library/svelte'
import { GripperClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/__fixtures__/InWidgetsProvider.svelte'
import {
	mutationCall,
	mutationCalls,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import GoToInputsWidget from '../GoToInputsWidget.svelte'
import GrabWidget from '../GrabWidget.svelte'
import OpenWidget from '../OpenWidget.svelte'
import StopWidget from '../StopWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const PROPS = { partID: 'test-part', resourceName: 'test-gripper' }

const open = () => screen.getByRole('button', { name: 'Open' })
const grab = () => screen.getByRole('button', { name: 'Grab' })
const stop = () => screen.getByRole('button', { name: /^stop$/iu })
const execute = () => screen.getByRole('button', { name: 'Execute' })

const sentMethods = () => mutationCalls().map((call) => call.method)

describe('Gripper widgets sharing one WidgetsProvider', () => {
	beforeEach(() => {
		stageQuery(GripperClient, 'getCurrentInputs', { data: [0.5] })
	})

	it('holds Open and Grab back while Open is in flight', async () => {
		render(InWidgetsProvider, {
			props: { component: [OpenWidget, GrabWidget, StopWidget], props: PROPS },
		})
		expect(grab()).toBeEnabled()

		await fireEvent.click(open())

		expect(grab()).toBeDisabled()
		expect(open()).toBeDisabled()
	})

	it('sends Stop while Open is in flight', async () => {
		render(InWidgetsProvider, {
			props: { component: [OpenWidget, GrabWidget, StopWidget], props: PROPS },
		})
		await fireEvent.click(open())
		expect(stop()).toBeEnabled()

		await fireEvent.click(stop())

		expect(sentMethods()).toEqual(['open', 'stop'])
	})

	it('enables Grab again once Open settles', async () => {
		render(InWidgetsProvider, { props: { component: [OpenWidget, GrabWidget], props: PROPS } })
		await fireEvent.click(open())
		expect(grab()).toBeDisabled()

		await mutationCall('open').resolve()

		expect(grab()).toBeEnabled()
	})

	it('holds Open and Grab back while GoToInputs is in flight', async () => {
		render(InWidgetsProvider, {
			props: { component: [OpenWidget, GrabWidget, GoToInputsWidget], props: PROPS },
		})

		await fireEvent.click(execute())

		expect(open()).toBeDisabled()
		expect(grab()).toBeDisabled()
		expect(mutationCall('goToInputs').args).toEqual([[0.5]])
	})

	it('holds Open and Execute back while Grab is in flight', async () => {
		render(InWidgetsProvider, {
			props: { component: [OpenWidget, GrabWidget, GoToInputsWidget], props: PROPS },
		})

		await fireEvent.click(grab())

		expect(open()).toBeDisabled()
		expect(execute()).toBeDisabled()
	})

	it('sends nothing from Execute while Open is in flight', async () => {
		render(InWidgetsProvider, {
			props: { component: [OpenWidget, GoToInputsWidget], props: PROPS },
		})
		await fireEvent.click(open())
		expect(execute()).toBeDisabled()

		await fireEvent.click(execute())

		expect(sentMethods()).toEqual(['open'])
	})

	it.each([
		{ other: 'a different resourceName', partID: 'test-part', resourceName: 'other-gripper' },
		{ other: 'a different partID', partID: 'other-part', resourceName: 'test-gripper' },
	])('does not hold back a gripper with $other', async ({ partID, resourceName }) => {
		render(InWidgetsProvider, {
			props: {
				component: [
					{ component: GrabWidget, props: PROPS },
					{ component: OpenWidget, props: { partID, resourceName } },
				],
				props: PROPS,
			},
		})

		await fireEvent.click(grab())

		expect(open()).toBeEnabled()
	})
})
