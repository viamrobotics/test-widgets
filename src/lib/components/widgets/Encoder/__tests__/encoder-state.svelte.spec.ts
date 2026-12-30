import { fireEvent, render, screen } from '@testing-library/svelte'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import {
	mutationCall,
	mutationCalls,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import ResetPosition from '../ResetPositionWidget.svelte'
import ZeroPosition from '../ZeroPositionWidget.svelte'

const props = { partID: 'test-part', resourceName: 'test-encoder' }

const BUSY_REASON = 'Wait for the reset in flight to finish.'

function resetButton(index: number) {
	const button = screen.getAllByRole('button', { name: 'Set as zero' })[index]
	if (button === undefined) throw new Error(`No Set as zero button at index ${index}`)
	return button
}

function statusLines() {
	return screen.getAllByTestId('status-line').map((line) => line.textContent.trim())
}

function failReset() {
	return mutationCall('resetPosition').reject(new Error('encoder refused to reset'))
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Encoder widgets sharing one WidgetsProvider', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('holds both ResetPosition widgets back while either one resets', async () => {
		render(InWidgetsProvider, {
			props: { component: [ResetPosition, ResetPosition], props },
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
			props: { component: [ResetPosition, ResetPosition], props },
		})

		await fireEvent.click(resetButton(0))

		await mutationCall('resetPosition').resolve()

		expect(resetButton(0), 'the widget that sent the reset').toBeEnabled()
		expect(resetButton(1), 'the other widget').toBeEnabled()
	})

	it.each([
		{ name: 'another resource name', other: { ...props, resourceName: 'other-encoder' } },
		{ name: 'another part ID', other: { ...props, partID: 'other-part' } },
	])('shares no group with an encoder under $name', async ({ other }) => {
		render(InWidgetsProvider, {
			props: {
				component: [
					{ component: ResetPosition, props },
					{ component: ResetPosition, props: other },
				],
				props,
			},
		})

		await fireEvent.click(resetButton(0))

		expect(resetButton(0), 'the encoder that resets').toBeDisabled()
		expect(resetButton(1), 'the other encoder').toBeEnabled()
	})

	it('holds ZeroPosition back with the busy reason while ResetPosition resets', async () => {
		render(InWidgetsProvider, {
			props: { component: [ResetPosition, ZeroPosition], props },
		})

		await fireEvent.click(resetButton(0))

		expect(resetButton(1)).toBeDisabled()
		expect(resetButton(1)).toHaveAccessibleDescription(BUSY_REASON)
	})

	it('shows ZeroPosition the failure of a reset ResetPosition sent', async () => {
		render(InWidgetsProvider, {
			props: { component: [ResetPosition, ZeroPosition], props },
		})

		await fireEvent.click(resetButton(0))

		await failReset()

		await expect.poll(statusLines).toEqual(['Set as zero failed', 'Set as zero failed'])
	})

	it('drops the failure on both widgets when the next reset succeeds', async () => {
		render(InWidgetsProvider, {
			props: { component: [ResetPosition, ZeroPosition], props },
		})

		await fireEvent.click(resetButton(0))
		await failReset()
		await expect.poll(statusLines).toEqual(['Set as zero failed', 'Set as zero failed'])

		await fireEvent.click(resetButton(0))
		await mutationCall('resetPosition').resolve()

		await expect.poll(statusLines).toEqual(['Zero set', ''])
	})
})
