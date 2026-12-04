import { fireEvent, render, screen, waitFor } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { GantryClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/__fixtures__/InWidgetsProvider.svelte'
import {
	mutationCall,
	mutationCalls,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { DEFAULT_JOG_QUEUE_TIMING } from '#lib/components/useJogQueue.svelte.js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import Home from '../Home.svelte'
import MoveToPosition from '../MoveToPositionWidget.svelte'
import QuickMove from '../QuickMoveWidget.svelte'
import Stop from '../StopWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const PROPS = { partID: 'test-part', resourceName: 'test-gantry' }
const HOMING_STATUS = 'Homing. Steps resume when it finishes'

const executeButton = () => screen.getByRole('button', { name: /execute/iu })
const homeButton = () => screen.getByRole('button', { name: 'Home' })
const stopButton = () => screen.getByRole('button', { name: /^stop$/iu })
const methods = () => mutationCalls().map((call) => call.method)

describe('Gantry widgets sharing one WidgetsProvider', () => {
	afterEach(() => {
		vi.useRealTimers()
	})

	beforeEach(() => {
		stageQuery(GantryClient, 'getPosition', { data: [11, 22] })
		stageQuery(GantryClient, 'getLengths', { data: [1000, 600] })
	})

	it('holds QuickMove and MoveToPosition back while Home is in flight', async () => {
		render(InWidgetsProvider, {
			props: { component: [Home, QuickMove, MoveToPosition], props: PROPS },
		})

		await fireEvent.click(homeButton())

		const jog = screen.getByRole('button', { name: '+10 mm, Axis 0' })
		expect(executeButton()).toBeDisabled()
		expect(executeButton()).not.toHaveAttribute('disabled')
		expect(executeButton()).not.toHaveAttribute('aria-busy')
		expect(jog).toBeDisabled()
		expect(jog).not.toHaveAttribute('disabled')
		expect(jog).not.toHaveAttribute('aria-busy')
	})

	it('sends Stop while Home is in flight', async () => {
		render(InWidgetsProvider, { props: { component: [Home, Stop], props: PROPS } })
		await fireEvent.click(homeButton())

		await fireEvent.click(stopButton())

		expect(methods()).toEqual(['home', 'stop'])
	})

	it('keeps the homing status while Stop is pressed', async () => {
		render(InWidgetsProvider, { props: { component: [Home, QuickMove, Stop], props: PROPS } })
		await fireEvent.click(homeButton())

		await fireEvent.click(stopButton())

		expect(screen.getByText(HOMING_STATUS)).toBeInTheDocument()
	})

	it('drops a Home press made while MoveToPosition is in flight', async () => {
		render(InWidgetsProvider, { props: { component: [Home, MoveToPosition], props: PROPS } })
		await fireEvent.click(executeButton())

		await fireEvent.click(homeButton())

		expect(methods()).toEqual(['moveToPosition'])
	})

	it('enables Home and Execute again once MoveToPosition settles', async () => {
		render(InWidgetsProvider, { props: { component: [Home, MoveToPosition], props: PROPS } })
		await fireEvent.click(executeButton())

		await mutationCall('moveToPosition').resolve()

		await waitFor(() => {
			expect(executeButton()).not.toBeDisabled()
		})
		expect(homeButton()).not.toBeDisabled()
	})

	it('drops a QuickMove target not yet sent when Stop is pressed', async () => {
		vi.useFakeTimers()
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
		render(InWidgetsProvider, { props: { component: [QuickMove, Stop], props: PROPS } })
		await user.click(screen.getByRole('button', { name: '+10 mm, Axis 0' }))

		await fireEvent.click(stopButton())
		await vi.advanceTimersByTimeAsync(DEFAULT_JOG_QUEUE_TIMING.sendDebounceMs)

		expect(methods()).toEqual(['stop'])
	})

	it('shares no group across two gantries', async () => {
		render(InWidgetsProvider, {
			props: {
				component: [
					MoveToPosition,
					{
						component: MoveToPosition,
						props: { ...PROPS, resourceName: 'other-gantry' },
					},
				],
				props: PROPS,
			},
		})
		const [first, second] = screen.getAllByRole('button', { name: /execute/iu })
		if (first === undefined || second === undefined) throw new Error('Expected two Execute buttons')

		await fireEvent.click(first)

		expect(first).toBeDisabled()
		expect(first).not.toHaveAttribute('disabled')
		expect(first).not.toHaveAttribute('aria-busy')
		expect(second).not.toBeDisabled()
	})

	it('shares no group across two parts with the same resource name', async () => {
		render(InWidgetsProvider, {
			props: {
				component: [
					Home,
					{
						component: MoveToPosition,
						props: { ...PROPS, partID: 'other-part' },
					},
				],
				props: PROPS,
			},
		})

		await fireEvent.click(homeButton())

		expect(executeButton()).not.toBeDisabled()
	})
})
