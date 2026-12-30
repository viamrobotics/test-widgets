import '../../../app.css'

import { fireEvent, render, screen, waitFor } from '@testing-library/svelte'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import StopRow from '../StopRow.svelte'
import { isShowingProgress } from './fixtures/is-showing-progress'
import { shownStatusText, statusText, stopButton } from './fixtures/locators'

async function failStop() {
	await fireEvent.click(stopButton())
	await waitFor(() => {
		expect(statusText()).toBe('Stop failed')
	})
}

describe('<StopRow>', () => {
	it('draws the button at the left edge of the row', () => {
		const { container } = render(StopRow, { props: { onstop: vi.fn() } })

		expect(stopButton().getBoundingClientRect().left).toBe(container.getBoundingClientRect().left)
	})

	it('floats a failure under the button without changing the size of the row', async () => {
		const { container } = render(StopRow, {
			props: { onstop: vi.fn().mockRejectedValue(new Error('refused')) },
		})
		const idle = container.getBoundingClientRect()

		await failStop()

		const panel = await screen.findByRole('tooltip')
		expect(panel).toHaveTextContent('Stop failed')
		await waitFor(() => {
			expect(panel.getBoundingClientRect().top).toBeGreaterThanOrEqual(
				stopButton().getBoundingClientRect().bottom
			)
			expect(panel.getBoundingClientRect().left).toBeCloseTo(
				stopButton().getBoundingClientRect().left,
				0
			)
		})
		expect(container.getBoundingClientRect()).toEqual(idle)
	})

	it('keeps the failure open when the pointer leaves the button', async () => {
		render(StopRow, { props: { onstop: vi.fn().mockRejectedValue(new Error('refused')) } })
		await userEvent.click(stopButton())
		await screen.findByRole('tooltip')

		await userEvent.unhover(stopButton())

		expect(screen.getByRole('tooltip')).toHaveTextContent('Stop failed')
	})

	it('closes the failure on Escape', async () => {
		render(StopRow, { props: { onstop: vi.fn().mockRejectedValue(new Error('refused')) } })
		await failStop()
		await screen.findByRole('tooltip')

		await userEvent.keyboard('{Escape}')

		await waitFor(() => {
			expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
		})
	})

	it('shows progress until the stop succeeds, and tells only a screen reader it was sent', async () => {
		const call = Promise.withResolvers<void>()
		render(StopRow, { props: { onstop: () => call.promise } })
		expect(isShowingProgress(stopButton())).toBe(false)

		await fireEvent.click(stopButton())
		expect(isShowingProgress(stopButton())).toBe(true)
		expect(statusText()).toBe('Stopping')
		expect(shownStatusText()).toBe('')

		call.resolve()
		await waitFor(() => {
			expect(isShowingProgress(stopButton())).toBe(false)
		})
		expect(statusText()).toBe('Stop sent')
		expect(shownStatusText()).toBe('')
	})

	it('drops the progress when the stop fails', async () => {
		render(StopRow, { props: { onstop: vi.fn().mockRejectedValue(new Error('refused')) } })

		await failStop()

		expect(isShowingProgress(stopButton())).toBe(false)
	})

	it('clears a failure on the next press, before that stop settles', async () => {
		const onstop = vi
			.fn()
			.mockRejectedValueOnce(new Error('refused'))
			.mockReturnValue(Promise.withResolvers<void>().promise)
		render(StopRow, { props: { onstop } })
		await failStop()

		await fireEvent.click(stopButton())

		await waitFor(() => {
			expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
		})
		expect(isShowingProgress(stopButton())).toBe(true)
	})

	it('sends again while a stop is being sent', async () => {
		const onstop = vi.fn().mockReturnValue(Promise.withResolvers<void>().promise)
		render(StopRow, { props: { onstop } })

		await fireEvent.click(stopButton())
		await fireEvent.click(stopButton())

		expect(onstop).toHaveBeenCalledTimes(2)
	})

	it('keeps showing the newest press when an older one fails', async () => {
		const first = Promise.withResolvers<void>()
		const onstop = vi
			.fn()
			.mockReturnValueOnce(first.promise)
			.mockReturnValue(Promise.withResolvers<void>().promise)
		render(StopRow, { props: { onstop } })
		await fireEvent.click(stopButton())
		await fireEvent.click(stopButton())

		first.reject(new Error('refused'))
		await expect(first.promise).rejects.toThrow('refused')

		expect(statusText()).toBe('Stopping')
		expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
		expect(isShowingProgress(stopButton())).toBe(true)
	})
})
