import { fireEvent, render, screen } from '@testing-library/svelte'
import InWidgetsProvider from '#lib/__tests__/__fixtures__/InWidgetsProvider.svelte'
import {
	mutationCall,
	mutationCalls,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Subject from '../OpenWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const BUSY_REASON = 'Wait for the gripper to finish moving.'

const renderSubject = () =>
	render(InWidgetsProvider, {
		props: { component: Subject, props: { partID: 'test-part', resourceName: 'test-gripper' } },
	})

const button = () => screen.getByRole('button', { name: 'Open' })

describe('Gripper Open widget', () => {
	it('sends open with no arguments when the button is clicked', async () => {
		renderSubject()

		await fireEvent.click(button())

		expect(mutationCalls()).toHaveLength(1)
		expect(mutationCall('open')).toMatchObject({
			args: [],
			name: 'test-gripper',
			partID: 'test-part',
		})
	})

	it('says Opened when Open returns', async () => {
		renderSubject()
		await fireEvent.click(button())

		await mutationCall('open').resolve()

		expect(await screen.findByText('Opened')).toBeInTheDocument()
	})

	it('announces Opening while its call is in flight', async () => {
		renderSubject()

		await fireEvent.click(button())

		expect(screen.getByText('Opening')).toBeInTheDocument()
	})

	it('holds Open back and says why while its call is in flight', async () => {
		renderSubject()

		await fireEvent.click(button())

		expect(button()).toBeDisabled()
		expect(button()).not.toHaveAttribute('disabled')
		expect(button()).not.toHaveAttribute('aria-busy')
		expect(button()).toHaveAccessibleDescription(BUSY_REASON)
	})

	it('says Open failed when the call fails', async () => {
		renderSubject()
		await fireEvent.click(button())

		await mutationCall('open').reject(new Error('gripper refused'))

		expect(await screen.findByText('Open failed')).toBeInTheDocument()
	})

	it('sends nothing for a second press while its call is in flight', async () => {
		renderSubject()
		await fireEvent.click(button())

		await fireEvent.click(button())

		expect(mutationCalls()).toHaveLength(1)
	})

	it("shows the open error in the section's error indicator", async () => {
		renderSubject()
		await fireEvent.click(button())
		await mutationCall('open').reject(new Error('gripper refused to open'))

		await fireEvent.focusIn(
			screen.getByRole('button', { name: 'Open: 1 error, copy to clipboard' })
		)

		expect(screen.getByText(/gripper refused to open/iu)).toBeInTheDocument()
	})
})

describe('Gripper Open widget in a 320 px pane', () => {
	it('does not scroll horizontally', async () => {
		const { pane, root } = await renderInPane(Subject)

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
