import '../../../../../app.css'

import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { SwitchClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/__fixtures__/InWidgetsProvider.svelte'
import {
	mutationCall,
	mutationCalls,
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import GetNumberOfPositions from '../GetNumberOfPositionsWidget.svelte'
import GetPosition from '../GetPositionWidget.svelte'
import SetPosition from '../PositionView.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const PROPS = { partID: 'test-part', resourceName: 'test-switch' }
const HELD_BACK_REASON = 'Waiting for the last position change to finish.'

const expectEveryRadioHeldBack = async () => {
	await vi.waitFor(() => {
		for (const radio of screen.getAllByRole('radio')) {
			expect(radio).toHaveAttribute('aria-disabled', 'true')
		}
	})
}

const expectEveryRadioFree = async () => {
	await vi.waitFor(() => {
		for (const radio of screen.getAllByRole('radio'))
			expect(radio).not.toHaveAttribute('aria-disabled')
	})
}

const findAuto = async (index: number) => {
	await document.fonts.ready
	const autos = await screen.findAllByRole('radio', { name: 'Auto' })
	const auto = autos[index]
	if (!auto) throw new Error(`No Auto radio at index ${index}`)
	return auto
}

describe('Switch widgets sharing one WidgetsProvider', () => {
	beforeEach(() => {
		localStorage.clear()
		stageQuery(SwitchClient, 'getPosition', { data: 1 })
		stageQuery(SwitchClient, 'getNumberOfPositions', { data: [3, ['Off', 'On', 'Auto']] })
	})

	it('shares the position group between two SetPosition widgets', async () => {
		render(InWidgetsProvider, { props: { component: [SetPosition, SetPosition], props: PROPS } })
		const auto = await findAuto(0)
		await expectEveryRadioFree()

		await userEvent.click(auto)

		await expectEveryRadioHeldBack()
		expect(mutationCalls()).toHaveLength(1)

		const otherAuto = await findAuto(1)
		expect(otherAuto).toHaveAccessibleDescription(HELD_BACK_REASON)
		await userEvent.click(otherAuto)
		expect(mutationCalls(), 'a pick from the other widget').toHaveLength(1)

		await mutationCall('setPosition').resolve()

		await expectEveryRadioFree()
	})

	it('shares no group across two switches', async () => {
		render(InWidgetsProvider, {
			props: {
				component: [
					SetPosition,
					{ component: SetPosition, props: { ...PROPS, resourceName: 'other-switch' } },
				],
				props: PROPS,
			},
		})
		const auto = await findAuto(0)

		await userEvent.click(auto)

		await vi.waitFor(() => {
			expect(screen.getAllByRole('radio', { name: 'Off' })[0]).toHaveAttribute(
				'aria-disabled',
				'true'
			)
		})
		expect(screen.getAllByRole('radio', { name: 'Off' })[1]).not.toHaveAttribute('aria-disabled')
	})

	it('shares no group across two parts naming the same switch', async () => {
		render(InWidgetsProvider, {
			props: {
				component: [
					SetPosition,
					{ component: SetPosition, props: { ...PROPS, partID: 'other-part' } },
				],
				props: PROPS,
			},
		})
		const auto = await findAuto(0)

		await userEvent.click(auto)

		await vi.waitFor(() => {
			expect(screen.getAllByRole('radio', { name: 'Off' })[0]).toHaveAttribute(
				'aria-disabled',
				'true'
			)
		})
		expect(screen.getAllByRole('radio', { name: 'Off' })[1]).not.toHaveAttribute('aria-disabled')
	})

	it('keeps the position queries live while a pick is in flight', async () => {
		render(InWidgetsProvider, {
			props: { component: [SetPosition, GetPosition, GetNumberOfPositions], props: PROPS },
		})
		const auto = await findAuto(0)
		await userEvent.click(auto)
		await expectEveryRadioHeldBack()

		stageQuery(SwitchClient, 'getPosition', { data: 2 })

		await vi.waitFor(() => {
			expect(screen.getByRole('group', { name: 'Position' })).toHaveTextContent('2')
		})
		expect(queryRequest('getPosition').options.enabled).not.toBe(false)
		expect(queryRequest('getNumberOfPositions').options.enabled).not.toBe(false)
	})
})
