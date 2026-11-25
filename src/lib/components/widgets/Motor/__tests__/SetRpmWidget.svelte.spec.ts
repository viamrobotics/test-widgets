import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import InWidgetsProvider from '#lib/__tests__/__fixtures__/InWidgetsProvider.svelte'
import { mutationCall } from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import Subject from '../SetRpmWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const renderSubject = () =>
	render(InWidgetsProvider, {
		props: { component: Subject, props: { partID: 'test-part', resourceName: 'test-motor' } },
	})

describe('Motor SetRPM widget', () => {
	it('renders the SetRPM section heading', () => {
		renderSubject()

		expect(screen.getByRole('heading', { name: 'SetRPM' })).toBeInTheDocument()
	})

	it('sends the typed value to setRPM on the motor when the button is clicked', async () => {
		renderSubject()

		const numericInput = screen.getByRole('spinbutton')
		await userEvent.clear(numericInput)
		await userEvent.type(numericInput, '45')
		await userEvent.click(screen.getByRole('button', { name: /^set rpm$/iu }))

		expect(mutationCall('setRPM')).toMatchObject({
			args: [45],
			name: 'test-motor',
			partID: 'test-part',
		})
	})

	it("shows the mutation error in the section's error indicator", async () => {
		renderSubject()
		await fireEvent.click(screen.getByRole('button', { name: /^set rpm$/iu }))

		await mutationCall('setRPM').reject(new Error('motor refused to move'))

		expect(
			screen.getByRole('button', { name: 'SetRPM: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})
})
