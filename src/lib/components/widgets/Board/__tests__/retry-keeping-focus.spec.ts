import { describe, expect, it, onTestFinished } from 'vitest'

import { retryKeepingFocus } from '../retry-keeping-focus'

const addButton = (label: string) => {
	const button = document.createElement('button')
	button.textContent = label
	document.body.append(button)
	onTestFinished(() => {
		button.remove()
	})
	return button
}

describe('retryKeepingFocus', () => {
	it('moves focus to the next target when the focused button is gone after the retry', async () => {
		const retry = addButton('Retry')
		const next = addButton('Next')
		retry.focus()

		await retryKeepingFocus(
			retry,
			async () => {
				retry.remove()
			},
			() => next
		)

		expect(next).toHaveFocus()
	})

	it('leaves focus on the button when the retry keeps it on the page', async () => {
		const retry = addButton('Retry')
		const next = addButton('Next')
		retry.focus()

		await retryKeepingFocus(
			retry,
			async () => undefined,
			() => next
		)

		expect(retry).toHaveFocus()
	})

	it('does not move focus when the button did not hold it', async () => {
		const retry = addButton('Retry')
		const next = addButton('Next')
		const other = addButton('Other')
		other.focus()

		await retryKeepingFocus(
			retry,
			async () => {
				retry.remove()
			},
			() => next
		)

		expect(other).toHaveFocus()
	})

	it('does not move focus when the retry already moved it somewhere', async () => {
		const retry = addButton('Retry')
		const next = addButton('Next')
		const other = addButton('Other')
		retry.focus()

		await retryKeepingFocus(
			retry,
			async () => {
				retry.remove()
				other.focus()
			},
			() => next
		)

		expect(other).toHaveFocus()
	})

	it('waits for the retry before it reads the focus', async () => {
		const retry = addButton('Retry')
		const next = addButton('Next')
		retry.focus()
		const { promise, resolve } = Promise.withResolvers<void>()

		const settled = retryKeepingFocus(
			retry,
			() => promise,
			() => next
		)
		retry.remove()
		resolve()
		await settled

		expect(next).toHaveFocus()
	})

	it('moves nothing when there is no next target', async () => {
		const retry = addButton('Retry')
		retry.focus()

		await retryKeepingFocus(
			retry,
			async () => {
				retry.remove()
			},
			() => null
		)

		expect(document.body).toHaveFocus()
	})
})
