import { fireEvent, render, screen } from '@testing-library/svelte'
import { MotorClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/__fixtures__/InWidgetsProvider.svelte'
import {
	mutationCall,
	mutationCalls,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import GoFor from '../GoForView.svelte'
import GoTo from '../GoToView.svelte'
import Move from '../MoveControl.svelte'
import QuickMove from '../QuickMoveWidget.svelte'
import ResetZeroPosition from '../ResetZeroPositionWidget.svelte'
import SetPower from '../SetPowerWidget.svelte'
import SetRpm from '../SetRpmWidget.svelte'
import Stop from '../StopWidget.svelte'
import BesideHolder from './__fixtures__/BesideHolder.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const PROPS = { partID: 'test-part', resourceName: 'test-motor' }

const executeButtons = () =>
	screen.getAllByRole('button', { name: /^(?:set power|set rpm|go for|go to|reset zero)$/iu })

const heldBackNames = () =>
	executeButtons()
		.filter((button) => button.getAttribute('aria-disabled') === 'true')
		.map((button) => button.textContent.trim())

const firstButton = (name: string) => {
	const [first] = screen.getAllByRole('button', { name })
	if (first === undefined) throw new Error(`No button named ${name}`)
	return first
}

const clickFirstExecute = async () => {
	const [first] = executeButtons()
	if (first === undefined) throw new Error('The widgets drew no execute button')
	await fireEvent.click(first)
}

const methodsCalled = () => mutationCalls().map((call) => call.method)

const resourceChangeRows = [
	{
		name: 'SetPower',
		widget: SetPower,
		holder: ResetZeroPosition,
		holderButton: 'Reset zero',
		heldButton: /^set power$/iu,
	},
	{
		name: 'SetRpm',
		widget: SetRpm,
		holder: SetPower,
		holderButton: 'Set power',
		heldButton: /^set rpm$/iu,
	},
	{
		name: 'GoFor',
		widget: GoFor,
		holder: SetPower,
		holderButton: 'Set power',
		heldButton: /^go for$/iu,
	},
	{
		name: 'GoTo',
		widget: GoTo,
		holder: SetPower,
		holderButton: 'Set power',
		heldButton: /^go to$/iu,
	},
	{
		name: 'ResetZeroPosition',
		widget: ResetZeroPosition,
		holder: SetPower,
		holderButton: 'Set power',
		heldButton: /^reset zero$/iu,
	},
	{
		name: 'Move',
		widget: Move,
		holder: SetPower,
		holderButton: 'Set power',
		heldButton: /^go for$/iu,
	},
	{
		name: 'QuickMove',
		widget: QuickMove,
		holder: SetPower,
		holderButton: 'Set power',
		heldButton: /forward/iu,
	},
]

describe('Motor widgets sharing one WidgetsProvider', () => {
	beforeEach(() => {
		stageQuery(MotorClient, 'getProperties', { data: { positionReporting: true } })
	})

	it('holds back every other motion widget while one call is in flight', async () => {
		render(InWidgetsProvider, {
			props: { component: [SetPower, GoFor, ResetZeroPosition, Stop], props: PROPS },
		})
		expect(heldBackNames(), 'nothing is held back before a call').toEqual([])

		await clickFirstExecute()

		expect(heldBackNames()).toEqual(['Set power', 'Go for', 'Reset zero'])
	})

	it('sends Stop while a motion call is in flight', async () => {
		render(InWidgetsProvider, {
			props: { component: [SetPower, GoFor, ResetZeroPosition, Stop], props: PROPS },
		})
		await clickFirstExecute()
		expect(screen.getByRole('button', { name: /^stop$/iu })).not.toHaveAttribute('aria-disabled')

		await fireEvent.click(screen.getByRole('button', { name: /^stop$/iu }))

		expect(mutationCall('stop').args).toEqual([])
		expect(methodsCalled()).toEqual(['setPower', 'stop'])
	})

	it('sends nothing but stop from any other motion widget while one call is in flight', async () => {
		render(InWidgetsProvider, {
			props: {
				component: [SetPower, GoFor, GoTo, SetRpm, Move, QuickMove, ResetZeroPosition],
				props: PROPS,
			},
		})
		await clickFirstExecute()

		for (const button of executeButtons()) await fireEvent.click(button)
		for (const name of [/forward/iu, /backward/iu]) {
			const button = screen.getByRole('button', { name })
			await fireEvent.keyDown(button, { key: ' ' })
			await fireEvent.keyUp(button, { key: ' ' })
		}

		expect(methodsCalled().filter((method) => method !== 'stop')).toEqual(['setPower'])
	})

	it('enables the other widgets again once the call settles', async () => {
		render(InWidgetsProvider, { props: { component: [SetPower, GoFor], props: PROPS } })
		await clickFirstExecute()
		expect(heldBackNames(), 'both widgets are held back mid-call').toEqual(['Set power', 'Go for'])

		await mutationCall('setPower').resolve()

		await expect.poll(heldBackNames).toEqual([])
	})

	it('enables the other widgets again once the call is rejected', async () => {
		render(InWidgetsProvider, { props: { component: [SetPower, GoFor], props: PROPS } })
		await clickFirstExecute()

		await mutationCall('setPower').reject(new Error('motor refused to move'))

		await expect.poll(heldBackNames).toEqual([])
	})

	it('shares no group across two motors', async () => {
		render(InWidgetsProvider, {
			props: {
				component: [
					SetPower,
					{ component: GoFor, props: { ...PROPS, resourceName: 'other-motor' } },
				],
				props: PROPS,
			},
		})

		await clickFirstExecute()

		expect(heldBackNames()).toEqual(['Set power'])
	})

	it('shares no group across two parts naming the same resource', async () => {
		render(InWidgetsProvider, {
			props: {
				component: [SetPower, { component: GoFor, props: { ...PROPS, partID: 'other-part' } }],
				props: PROPS,
			},
		})

		await clickFirstExecute()

		expect(heldBackNames()).toEqual(['Set power'])
	})

	it.each(resourceChangeRows)(
		'moves the $name widget onto the guard of the motor it is given',
		async ({ widget, holder, holderButton, heldButton }) => {
			const { rerender } = render(BesideHolder, {
				props: { holder, widget, resourceName: 'motor-a' },
			})
			await fireEvent.click(firstButton(holderButton))
			expect(screen.getByRole('button', { name: heldButton })).toBeDisabled()

			await rerender({ resourceName: 'motor-b' })

			expect(screen.getByRole('button', { name: heldButton })).not.toBeDisabled()
		}
	)
})
