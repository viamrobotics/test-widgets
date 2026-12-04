import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import InWidgetsProvider from '#lib/__tests__/__fixtures__/InWidgetsProvider.svelte'
import {
	mutationCall,
	mutationCalls,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import { BASE_BUSY_REASON } from '../base-state.svelte'
import Subject from '../MoveStraightWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const renderSubject = () =>
	render(InWidgetsProvider, {
		props: { component: Subject, props: { partID: 'test-part', resourceName: 'test-base' } },
	})

describe('Base MoveStraight widget', () => {
	it('sends moveStraight with the default values when Execute is clicked', async () => {
		renderSubject()

		await fireEvent.click(screen.getByRole('button', { name: /execute/iu }))

		expect(mutationCall('moveStraight')).toMatchObject({
			args: [200, 100],
			name: 'test-base',
			partID: 'test-part',
		})
	})

	it('sends an edited distance with the default speed', async () => {
		renderSubject()
		const distance = screen.getByRole('spinbutton', { name: /^distance/iu })
		await userEvent.clear(distance)
		await userEvent.type(distance, '151')

		await fireEvent.click(screen.getByRole('button', { name: /execute/iu }))

		expect(mutationCall('moveStraight').args).toEqual([151, 100])
	})

	it('holds Execute back while its own call is pending, and says why', async () => {
		renderSubject()
		await fireEvent.click(screen.getByRole('button', { name: /execute/iu }))
		const execute = screen.getByRole('button', { name: /execute/iu })

		await fireEvent.click(execute)

		expect(execute).toHaveAttribute('aria-disabled', 'true')
		expect(execute).toHaveAccessibleDescription(BASE_BUSY_REASON)
		expect(mutationCalls()).toHaveLength(1)
	})

	it("shows the moveStraight error in the section's error indicator", async () => {
		renderSubject()
		await fireEvent.click(screen.getByRole('button', { name: /execute/iu }))
		await mutationCall('moveStraight').reject(new Error('base refused moveStraight'))

		await fireEvent.focusIn(
			screen.getByRole('button', { name: 'MoveStraight: 1 error, copy to clipboard' })
		)

		expect(screen.getByText(/base refused moveStraight/iu)).toBeInTheDocument()
	})
})

describe('Base MoveStraight widget in a 320 px pane', () => {
	it('does not scroll horizontally', async () => {
		const { pane, root } = await renderInPane(Subject)

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
