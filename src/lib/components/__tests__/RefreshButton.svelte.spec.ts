import '../../../app.css'

import { mdiCheck, mdiRefresh } from '@mdi/js'
import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import Subject from '../RefreshButton.svelte'
import { createMockQuery } from './fixtures/create-mock-query'

const HIT_TARGET_PX = 24

function renderSubject(refetch = vi.fn().mockResolvedValue({ isError: false })) {
	render(Subject, { props: { label: 'Refresh properties', queries: [createMockQuery(refetch)] } })
	return { refetch, button: screen.getByRole('button', { name: 'Refresh properties' }) }
}

function iconPath(button: HTMLElement) {
	return button.querySelector('path')?.getAttribute('d')
}

describe('RefreshButton', () => {
	it('refetches its query once for a press', async () => {
		const { refetch, button } = renderSubject()

		await userEvent.click(button)

		expect(refetch).toHaveBeenCalledTimes(1)
	})

	it('shows a check and announces Refreshed once the read answers', async () => {
		const { button } = renderSubject()
		expect(iconPath(button), 'the icon before the press').toBe(mdiRefresh)

		await userEvent.click(button)

		await expect.poll(() => iconPath(button)).toBe(mdiCheck)
		await expect.poll(() => screen.getByRole('status').textContent.trim()).toBe('Refreshed')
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
