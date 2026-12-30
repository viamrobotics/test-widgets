import '../../../app.css'

import { fireEvent, render, waitFor } from '@testing-library/svelte'
import { describe, expect, it, vi } from 'vitest'

import StopRow from '../StopRow.svelte'
import { isShowingProgress } from './fixtures/is-showing-progress'
import { isWholeRightOf } from './fixtures/is-whole-right-of'
import { shownStatusText, statusLine, statusText, stopButton } from './fixtures/locators'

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

	it('shows a failed stop whole and in red, at the right of the button', async () => {
		const { container } = render(StopRow, {
			props: { onstop: vi.fn().mockRejectedValue(new Error('refused')) },
		})
		container.style.width = '20rem'

		await failStop()

		expect(statusLine()).toHaveClass('text-danger-dark')
		expect(isWholeRightOf(statusLine(), stopButton())).toBe(true)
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

		expect(shownStatusText()).toBe('')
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

		expect(shownStatusText()).toBe('')
		expect(isShowingProgress(stopButton())).toBe(true)
	})
})
