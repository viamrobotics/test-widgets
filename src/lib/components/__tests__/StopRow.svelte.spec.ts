import '../../../app.css'

import { fireEvent, render, screen, waitFor } from '@testing-library/svelte'
import { describe, expect, it, vi } from 'vitest'

import StopRow from '../StopRow.svelte'
import { isWholeOnRowOf } from './fixtures/is-whole-on-row-of'
import { statusLine } from './fixtures/locators'

function stopButton() {
	return screen.getByRole('button', { name: 'Stop' })
}

describe('<StopRow>', () => {
	it('shows a failed stop in red at the left of the button', async () => {
		const { container } = render(StopRow, {
			props: { onstop: vi.fn().mockRejectedValue(new Error('refused')) },
		})
		container.style.width = '20rem'

		await fireEvent.click(stopButton())

		await waitFor(() => {
			expect(statusLine()).toHaveTextContent('Stop failed')
		})

		expect(statusLine()).toHaveClass('text-danger-dark')
		expect(isWholeOnRowOf(statusLine(), stopButton())).toBe(true)
	})

	it.each([
		{ successText: 'Stopped', shown: 'Stopped' },
		{ successText: undefined, shown: '' },
	])('shows "$shown" once a stop with successText $successText succeeds', async (stopCase) => {
		const onstop = vi.fn().mockRejectedValueOnce(new Error('refused')).mockResolvedValue(undefined)
		render(StopRow, { props: { onstop, successText: stopCase.successText } })
		await fireEvent.click(stopButton())
		await waitFor(() => {
			expect(statusLine()).toHaveTextContent('Stop failed')
		})

		await fireEvent.click(stopButton())

		await waitFor(() => {
			expect(statusLine().textContent.trim()).toBe(stopCase.shown)
		})
	})

	it('keeps the result of the newest press when an older one settles later', async () => {
		const first = Promise.withResolvers<void>()
		const onstop = vi.fn().mockReturnValueOnce(first.promise).mockResolvedValue(undefined)
		render(StopRow, { props: { onstop, successText: 'Stopped' } })
		await fireEvent.click(stopButton())
		await fireEvent.click(stopButton())
		await waitFor(() => {
			expect(statusLine()).toHaveTextContent('Stopped')
		})

		first.reject(new Error('refused'))
		await expect(first.promise).rejects.toThrow('refused')

		expect(statusLine()).toHaveTextContent('Stopped')
	})
})
