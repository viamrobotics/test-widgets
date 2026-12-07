import { fireEvent, render, screen, waitFor } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { GantryClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import { executeButton, stopButton } from '#lib/components/__tests__/fixtures/locators.js'
import {
	mutationCall,
	mutationMethods,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { DEFAULT_JOG_QUEUE_TIMING } from '#lib/components/useJogQueue.svelte.js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import Home from '../Home.svelte'
import MoveToPosition from '../MoveToPositionWidget.svelte'
import QuickMove from '../QuickMoveWidget.svelte'
import Stop from '../StopWidget.svelte'

const props = { partID: 'test-part', resourceName: 'test-gantry' }

const HOMING_STATUS = 'Homing. Steps resume when it finishes'

function homeButton() {
	return screen.getByRole('button', { name: 'Home' })
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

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
			props: { component: [Home, QuickMove, MoveToPosition], props },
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
		render(InWidgetsProvider, { props: { component: [Home, Stop], props } })
		await fireEvent.click(homeButton())

		await fireEvent.click(stopButton())

		expect(mutationMethods()).toEqual(['home', 'stop'])
	})

	it('keeps the homing status while Stop is pressed', async () => {
		render(InWidgetsProvider, { props: { component: [Home, QuickMove, Stop], props } })
		await fireEvent.click(homeButton())

		await fireEvent.click(stopButton())

		expect(screen.getByText(HOMING_STATUS)).toBeInTheDocument()
	})

	it('drops a Home press made while MoveToPosition is in flight', async () => {
		render(InWidgetsProvider, { props: { component: [Home, MoveToPosition], props } })
		await fireEvent.click(executeButton())

		await fireEvent.click(homeButton())

		expect(mutationMethods()).toEqual(['moveToPosition'])
	})

	it('enables Home and Execute again once MoveToPosition settles', async () => {
		render(InWidgetsProvider, { props: { component: [Home, MoveToPosition], props } })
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
		render(InWidgetsProvider, { props: { component: [QuickMove, Stop], props } })
		await user.click(screen.getByRole('button', { name: '+10 mm, Axis 0' }))

		await fireEvent.click(stopButton())
		await vi.advanceTimersByTimeAsync(DEFAULT_JOG_QUEUE_TIMING.sendDebounceMs)

		expect(mutationMethods()).toEqual(['stop'])
	})

	it('shares no group across two gantries', async () => {
		render(InWidgetsProvider, {
			props: {
				component: [
					MoveToPosition,
					{
						component: MoveToPosition,
						props: { ...props, resourceName: 'other-gantry' },
					},
				],
				props,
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
						props: { ...props, partID: 'other-part' },
					},
				],
				props,
			},
		})

		await fireEvent.click(homeButton())

		expect(executeButton()).not.toBeDisabled()
	})
})
