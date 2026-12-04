import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import InWidgetsProvider from '#lib/__tests__/__fixtures__/InWidgetsProvider.svelte'
import { mutationCall } from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import Subject from '../SetPowerWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const renderSubject = () =>
	render(InWidgetsProvider, {
		props: { component: Subject, props: { partID: 'test-part', resourceName: 'test-motor' } },
	})

describe('Motor SetPower widget', () => {
	it('renders the SetPower section heading', () => {
		renderSubject()

		expect(screen.getByRole('heading', { name: 'SetPower' })).toBeInTheDocument()
	})

	it('sends the typed value to setPower on the motor when the button is clicked', async () => {
		renderSubject()

		const numericInput = screen.getByRole('spinbutton')
		await userEvent.clear(numericInput)
		await userEvent.type(numericInput, '0.75')
		await userEvent.click(screen.getByRole('button', { name: /^set power$/iu }))

		expect(mutationCall('setPower')).toMatchObject({
			args: [0.75],
			name: 'test-motor',
			partID: 'test-part',
		})
	})

	it("shows the mutation error in the section's error indicator", async () => {
		renderSubject()
		await fireEvent.click(screen.getByRole('button', { name: /^set power$/iu }))

		await mutationCall('setPower').reject(new Error('motor refused to move'))

		expect(
			screen.getByRole('button', { name: 'SetPower: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})
})
