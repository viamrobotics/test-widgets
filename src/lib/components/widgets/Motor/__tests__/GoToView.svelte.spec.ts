import { fireEvent, render, screen } from '@testing-library/svelte'
import InWidgetsProvider from '#lib/__tests__/__fixtures__/InWidgetsProvider.svelte'
import { mutationCall } from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import Subject from '../GoToView.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const renderSubject = () =>
	render(InWidgetsProvider, {
		props: { component: Subject, props: { partID: 'test-part', resourceName: 'test-motor' } },
	})

describe('Motor GoToView', () => {
	it('sends the default RPM and target position to goTo on the motor when Go to is pressed', async () => {
		renderSubject()

		await fireEvent.click(screen.getByRole('button', { name: /^go to$/iu }))

		expect(mutationCall('goTo')).toMatchObject({
			args: [10, 0.5],
			name: 'test-motor',
			partID: 'test-part',
		})
	})

	it('holds Go to back with the busy reason until the call settles', async () => {
		renderSubject()
		const goTo = screen.getByRole('button', { name: /^go to$/iu })
		await fireEvent.click(goTo)

		goTo.focus()
		expect(goTo).toHaveAttribute('aria-disabled', 'true')
		expect(goTo).toHaveAccessibleDescription('Wait for the motor move in flight to finish.')

		await mutationCall('goTo').resolve()

		expect(goTo).not.toHaveAttribute('aria-disabled', 'true')
	})

	it('names the failed call in the GoTo error indicator', async () => {
		renderSubject()
		await fireEvent.click(screen.getByRole('button', { name: /^go to$/iu }))

		await mutationCall('goTo').reject(new Error('motor refused to move'))

		expect(
			screen.getByRole('button', { name: 'GoTo: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})
})
