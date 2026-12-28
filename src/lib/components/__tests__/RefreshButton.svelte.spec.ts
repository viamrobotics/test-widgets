import '../../../app.css'

import { mdiCheck, mdiRefresh } from '@mdi/js'
import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { flush } from '#lib/components/__tests__/fixtures/fake-timers.js'
import { tick } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'

import Subject from '../RefreshButton.svelte'
import { createMockQuery } from './fixtures/create-mock-query'

const HIT_TARGET_PX = 24

const NOTIFY_DURATION_MS = 500

function renderSubject(refetch = vi.fn().mockResolvedValue({ isError: false })) {
	render(Subject, { props: { label: 'Refresh properties', queries: [createMockQuery(refetch)] } })
	return { refetch, button: screen.getByRole('button', { name: 'Refresh properties' }) }
}

function iconPath(button: HTMLElement) {
	return button.querySelector('path')?.getAttribute('d')
}

describe('RefreshButton', () => {
	afterEach(() => {
		vi.useRealTimers()
	})

	it('refetches its query once for a press', async () => {
		const { refetch, button } = renderSubject()

		await userEvent.click(button)

		expect(refetch).toHaveBeenCalledTimes(1)
	})

	it('shows a check and announces Refreshed once the read answers', async () => {
		const { button } = renderSubject()
		expect(iconPath(button), 'the icon before the press').toBe(mdiRefresh)

		vi.useFakeTimers()
		button.click()
		await flush()
		await tick()

		expect(iconPath(button), 'the icon once it answers').toBe(mdiCheck)
		expect(screen.getByRole('status').textContent.trim()).toBe('Refreshed')

		await vi.advanceTimersByTimeAsync(NOTIFY_DURATION_MS)
		expect(iconPath(button), 'the icon after the notice').toBe(mdiRefresh)
	})

	it('sends nothing and says why while the query is disabled by a lost connection', async () => {
		const refetch = vi.fn()
		render(Subject, {
			props: {
				label: 'Refresh properties',
				queries: [{ ...createMockQuery(refetch), isEnabled: false }],
			},
		})
		const button = screen.getByRole('button', { name: 'Refresh properties' })

		await userEvent.click(button)

		expect(refetch).not.toHaveBeenCalled()
		expect(button).toHaveAttribute('aria-disabled', 'true')
		expect(button).toHaveAccessibleDescription('The machine is not connected.')
	})

	it('shows its label in a tooltip that a screen reader does not read again', async () => {
		const { button } = renderSubject()

		await fireEvent.focusIn(button)

		expect(await screen.findByRole('tooltip')).toHaveTextContent('Refresh properties')
		expect(button).toHaveAccessibleDescription('')
	})

	it('shows only why it is held back in the tooltip while disconnected', async () => {
		render(Subject, {
			props: {
				label: 'Refresh properties',
				queries: [{ ...createMockQuery(vi.fn()), isEnabled: false }],
			},
		})
		const button = screen.getByRole('button', { name: 'Refresh properties' })

		await fireEvent.focusIn(button)

		const tooltip = await screen.findByRole('tooltip')
		expect(tooltip).toHaveTextContent('The machine is not connected.')
		expect(tooltip).not.toHaveTextContent('Refresh properties')
		expect(button).toHaveAccessibleDescription('The machine is not connected.')
	})

	it('keeps the refresh icon and announces Refresh failed when the read fails', async () => {
		const { button } = renderSubject(vi.fn().mockResolvedValue({ isError: true }))

		await userEvent.click(button)

		await expect.poll(() => screen.getByRole('status').textContent.trim()).toBe('Refresh failed')
		expect(iconPath(button)).toBe(mdiRefresh)
	})

	it('is a full-size pointer target', () => {
		const { button } = renderSubject()

		const { width, height } = button.getBoundingClientRect()
		expect(Math.min(width, height), 'the 24 px target size').toBeGreaterThanOrEqual(HIT_TARGET_PX)
	})
})
