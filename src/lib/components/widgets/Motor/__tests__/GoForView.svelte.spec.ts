import { fireEvent, render, screen } from '@testing-library/svelte'
import InWidgetsProvider from '#lib/__tests__/__fixtures__/InWidgetsProvider.svelte'
import { mutationCall } from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import Subject from '../GoForView.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const renderSubject = () =>
	render(InWidgetsProvider, {
		props: { component: Subject, props: { partID: 'test-part', resourceName: 'test-motor' } },
	})

describe('Motor GoForView', () => {
	it('sends the default RPM and revolutions to goFor on the motor when Go for is pressed', async () => {
		renderSubject()

		await fireEvent.click(screen.getByRole('button', { name: /^go for$/iu }))

		expect(mutationCall('goFor')).toMatchObject({
			args: [10, 1],
			name: 'test-motor',
			partID: 'test-part',
		})
	})

	it('holds Go for back with the busy reason until the call settles', async () => {
		renderSubject()
		const goFor = screen.getByRole('button', { name: /^go for$/iu })
		await fireEvent.click(goFor)

		goFor.focus()
		expect(goFor).toHaveAttribute('aria-disabled', 'true')
		expect(goFor).toHaveAccessibleDescription('Wait for the motor move in flight to finish.')

		await mutationCall('goFor').resolve()

		expect(goFor).not.toHaveAttribute('aria-disabled', 'true')
	})

	it('names the failed call in the GoFor error indicator', async () => {
		renderSubject()
		await fireEvent.click(screen.getByRole('button', { name: /^go for$/iu }))

		await mutationCall('goFor').reject(new Error('motor refused to move'))

		expect(
			screen.getByRole('button', { name: 'GoFor: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})
})
