import { fireEvent, render, screen } from '@testing-library/svelte'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import { renderInPane } from '#lib/components/__tests__/fixtures/render-in-pane.js'
import { mutationCall } from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import Subject from '../StopWidget.svelte'
import ArmStateProbe from './fixtures/ArmStateProbe.svelte'

const props = { partID: 'test-part', resourceName: 'test-arm' }

function renderSubject() {
	render(InWidgetsProvider, { props: { component: Subject, props } })
}

function renderWithProbe() {
	render(InWidgetsProvider, { props: { component: [Subject, ArmStateProbe], props } })
}

function pressStop() {
	return fireEvent.click(screen.getByRole('button', { name: /^stop$/iu }))
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Arm Stop widget', () => {
	it('sends stop with no arguments to its arm when the button is clicked', async () => {
		renderSubject()

		await pressStop()

		expect(mutationCall('stop')).toMatchObject({
			args: [],
			name: 'test-arm',
			partID: 'test-part',
		})
	})

	it('raises the hold cancel when the button is clicked', async () => {
		renderWithProbe()

		await pressStop()

		expect(screen.getByRole('status', { name: 'Hold cancels raised' })).toHaveTextContent('1')
	})

	it('sends stop while a motion call is in flight', async () => {
		renderWithProbe()
		await fireEvent.click(screen.getByRole('button', { name: 'Hold shared motion' }))

		await pressStop()

		expect(mutationCall('stop').args).toEqual([])
	})

	it("shows the stop error in the section's error indicator", async () => {
		renderSubject()
		await pressStop()

		await mutationCall('stop').reject(new Error('arm refused to stop'))
		await fireEvent.click(screen.getByRole('button', { name: 'Stop: 1 error, show details' }))

		expect(screen.getByText(/arm refused to stop/iu)).toBeInTheDocument()
	})

	it('writes "Stop failed" to the status line when stop rejects', async () => {
		renderSubject()
		await pressStop()

		await mutationCall('stop').reject(new Error('arm refused to stop'))

		expect(screen.getByTestId('status-line').textContent?.trim()).toBe('Stop failed')
	})

	it('clears the failure on the next press, before that call settles', async () => {
		renderSubject()
		await pressStop()
		await mutationCall('stop').reject(new Error('arm refused to stop'))
		expect(screen.getByTestId('status-line').textContent?.trim()).toBe('Stop failed')
		expect(await screen.findByRole('tooltip')).toHaveTextContent('Stop failed')

		await pressStop()

		expect(screen.getByTestId('status-line').textContent?.trim()).not.toBe('Stop failed')
		await vi.waitFor(() => {
			expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
		})
	})
})

describe('Arm Stop widget in a pane', () => {
	it('does not scroll horizontally', async () => {
		const { pane, root } = await renderInPane(Subject, { resourceName: 'test-arm' })

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
