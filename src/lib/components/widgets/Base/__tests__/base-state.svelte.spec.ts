import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import { stopButton } from '#lib/components/__tests__/fixtures/locators.js'
import {
	mutationCall,
	mutationCalls,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import MoveStraight from '../MoveStraightWidget.svelte'
import QuickMove from '../QuickMoveWidget.svelte'
import SetPower from '../SetPowerWidget.svelte'
import SetVelocity from '../SetVelocityWidget.svelte'
import Spin from '../SpinWidget.svelte'
import Stop from '../StopWidget.svelte'
import { forwardPad } from './fixtures/quick-move-locators.js'

const props = { partID: 'test-part', resourceName: 'test-base' }

function executeAt(index: number) {
	const button = screen.getAllByRole('button', { name: /execute/iu })[index]
	if (!button) throw new Error(`No Execute button at ${index}`)
	return button
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Base widgets sharing one WidgetsProvider', () => {
	it.each([
		['MoveStraight', 1],
		['SetPower', 2],
	])('holds back the %s Execute while Spin is in flight', async (name, index) => {
		render(InWidgetsProvider, {
			props: { component: [Spin, MoveStraight, SetPower], props },
		})

		await fireEvent.click(executeAt(0))

		expect(executeAt(index), `${name} Execute`).toHaveAttribute('aria-disabled', 'true')
	})

	it('holds back SetVelocity while Spin is in flight', async () => {
		render(InWidgetsProvider, { props: { component: [Spin, SetVelocity], props } })

		await fireEvent.click(executeAt(0))

		expect(executeAt(1), 'SetVelocity Execute').toHaveAttribute('aria-disabled', 'true')
	})

	it('holds back the Quick move pads while Spin is in flight', async () => {
		render(InWidgetsProvider, { props: { component: [Spin, QuickMove], props } })

		await fireEvent.click(executeAt(0))

		expect(forwardPad(), 'Forward pad').toHaveAttribute('aria-disabled', 'true')
	})

	it('holds back Spin while a Quick move drive is in flight', async () => {
		const user = userEvent.setup()
		render(InWidgetsProvider, { props: { component: [QuickMove, Spin], props } })

		await user.pointer({ target: forwardPad(), keys: '[MouseLeft>]' })

		expect(executeAt(0), 'Spin Execute').toHaveAttribute('aria-disabled', 'true')
	})

	it('keeps Stop live while a call is in flight', async () => {
		render(InWidgetsProvider, { props: { component: [Spin, Stop], props } })

		await fireEvent.click(executeAt(0))

		expect(stopButton(), 'Stop').not.toHaveAttribute('aria-disabled')
	})

	it('sends only the call that was made while it is in flight', async () => {
		render(InWidgetsProvider, { props: { component: [Spin, MoveStraight], props } })

		await fireEvent.click(executeAt(0))
		await fireEvent.click(executeAt(1))

		expect(mutationCalls().map(({ method, args }) => ({ method, args }))).toEqual([
			{ method: 'spin', args: [90, 45] },
		])
	})

	it('sends Stop while a call is in flight', async () => {
		render(InWidgetsProvider, { props: { component: [Spin, Stop], props } })
		await fireEvent.click(executeAt(0))

		await fireEvent.click(stopButton())

		expect(mutationCall('stop').args).toEqual([])
	})

	it('releases the other widgets once the call settles', async () => {
		render(InWidgetsProvider, { props: { component: [Spin, MoveStraight], props } })
		await fireEvent.click(executeAt(0))

		await mutationCall('spin').resolve()

		await vi.waitFor(() => {
			expect(executeAt(1), 'MoveStraight Execute').not.toHaveAttribute('aria-disabled')
		})
	})

	it('releases the other widgets once the call fails', async () => {
		render(InWidgetsProvider, { props: { component: [Spin, MoveStraight], props } })
		await fireEvent.click(executeAt(0))

		await mutationCall('spin').reject(new Error('base offline'))

		await vi.waitFor(() => {
			expect(executeAt(1), 'MoveStraight Execute').not.toHaveAttribute('aria-disabled')
		})
	})

	it('shares no group across two bases', async () => {
		render(InWidgetsProvider, {
			props: {
				component: [
					Spin,
					{ component: MoveStraight, props: { ...props, resourceName: 'other-base' } },
				],
				props,
			},
		})

		await fireEvent.click(executeAt(0))

		expect(executeAt(0), 'Spin Execute on the first base').toHaveAttribute('aria-disabled', 'true')
		expect(executeAt(1), 'MoveStraight Execute on the other base').not.toHaveAttribute(
			'aria-disabled'
		)
	})
})
