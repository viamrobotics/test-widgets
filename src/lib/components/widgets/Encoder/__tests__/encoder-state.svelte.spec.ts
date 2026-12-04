import { fireEvent, render, screen } from '@testing-library/svelte'
import InWidgetsProvider from '#lib/__tests__/__fixtures__/InWidgetsProvider.svelte'
import {
	mutationCall,
	mutationCalls,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import ResetPosition from '../ResetPositionWidget.svelte'
import ZeroPosition from '../ZeroPositionWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const PROPS = { partID: 'test-part', resourceName: 'test-encoder' }
const BUSY_REASON = 'Wait for the reset in flight to finish.'

const resetButton = (index: number) => {
	const button = screen.getAllByRole('button', { name: 'Reset to zero' })[index]
	if (button === undefined) throw new Error(`No Reset to zero button at index ${index}`)
	return button
}

const statusLines = () =>
	screen.getAllByTestId('status-line').map((line) => line.textContent.trim())

const failReset = () => mutationCall('resetPosition').reject(new Error('encoder refused to reset'))

describe('Encoder widgets sharing one WidgetsProvider', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('holds both ResetPosition widgets back while either one resets', async () => {
		render(InWidgetsProvider, {
			props: { component: [ResetPosition, ResetPosition], props: PROPS },
		})

		await fireEvent.click(resetButton(0))

		expect(resetButton(0), 'the widget that sent the reset').toBeDisabled()
		expect(resetButton(1), 'the other widget').toBeDisabled()
		expect(mutationCalls().map(({ method, args }) => [method, args])).toEqual([
			['resetPosition', []],
		])
	})

	it('frees both ResetPosition widgets when the reset settles', async () => {
		render(InWidgetsProvider, {
			props: { component: [ResetPosition, ResetPosition], props: PROPS },
		})
		await fireEvent.click(resetButton(0))

		await mutationCall('resetPosition').resolve()

		expect(resetButton(0), 'the widget that sent the reset').toBeEnabled()
		expect(resetButton(1), 'the other widget').toBeEnabled()
	})

	it.each([
		{ name: 'another resource name', other: { ...PROPS, resourceName: 'other-encoder' } },
		{ name: 'another part ID', other: { ...PROPS, partID: 'other-part' } },
	])('shares no group with an encoder under $name', async ({ other }) => {
		render(InWidgetsProvider, {
			props: {
				component: [
					{ component: ResetPosition, props: PROPS },
					{ component: ResetPosition, props: other },
				],
				props: PROPS,
			},
		})

		await fireEvent.click(resetButton(0))

		expect(resetButton(0), 'the encoder that resets').toBeDisabled()
		expect(resetButton(1), 'the other encoder').toBeEnabled()
	})

	it('holds ZeroPosition back with the busy reason while ResetPosition resets', async () => {
		render(InWidgetsProvider, {
			props: { component: [ResetPosition, ZeroPosition], props: PROPS },
		})

		await fireEvent.click(resetButton(0))

		expect(resetButton(1)).toBeDisabled()
		expect(resetButton(1)).toHaveAccessibleDescription(BUSY_REASON)
	})

	it('shows ZeroPosition the failure of a reset ResetPosition sent', async () => {
		render(InWidgetsProvider, {
			props: { component: [ResetPosition, ZeroPosition], props: PROPS },
		})
		await fireEvent.click(resetButton(0))

		await failReset()

		await expect.poll(statusLines).toEqual(['Reset failed', 'Reset failed'])
	})

	it('reads Position reset after a failed reset is followed by a success', async () => {
		render(InWidgetsProvider, {
			props: { component: [ResetPosition, ZeroPosition], props: PROPS },
		})
		await fireEvent.click(resetButton(0))
		await failReset()
		await expect.poll(statusLines).toEqual(['Reset failed', 'Reset failed'])

		await fireEvent.click(resetButton(0))
		await mutationCall('resetPosition').resolve()

		await expect.poll(statusLines).toEqual(['Position reset', ''])
	})
})
