import { screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { statusLine, statusText } from '#lib/components/__tests__/fixtures/locators.js'
import { mutationCall } from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import { isWholeOnRowOf } from '../../../__tests__/fixtures/is-whole-on-row-of'
import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../AdaptersWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

async function press(button: 'Load' | 'Unload') {
	await renderInPane(Subject)
	await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'me')
	await userEvent.type(screen.getByRole('textbox', { name: 'Path or URL' }), '/models/me')
	await userEvent.click(screen.getByRole('button', { name: button }))
}

describe('ChatModel.Adapters', () => {
	it.each<['Load' | 'Unload', string]>([
		['Load', 'loadAdapter'],
		['Unload', 'unloadAdapter'],
	])('says a failed %s failed, in red', async (button, method) => {
		await press(button)
		await mutationCall(method).reject(new Error('refused'))

		await expect.poll(statusText).toBe(`${button} failed`)
		expect(statusLine()).toHaveClass('text-danger-dark')
	})

	it.each<['Load' | 'Unload', string]>([
		['Load', 'loadAdapter'],
		['Unload', 'unloadAdapter'],
	])('shows a failure whole on the row of its button: %s', async (button, method) => {
		await press(button)
		await mutationCall(method).reject(new Error('refused'))
		await expect.poll(statusText).toBe(`${button} failed`)

		expect(isWholeOnRowOf(statusLine(), screen.getByRole('button', { name: 'Load' }))).toBe(true)
	})
})
