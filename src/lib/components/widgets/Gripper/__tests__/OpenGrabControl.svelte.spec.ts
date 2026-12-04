import { fireEvent, render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import InWidgetsProvider from '#lib/__tests__/__fixtures__/InWidgetsProvider.svelte'
import {
	mutationCall,
	mutationCalls,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import GrabWidget from '../GrabWidget.svelte'
import Subject from '../OpenGrabControl.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const BUSY_REASON = 'Wait for the gripper to finish moving.'
const PROPS = { partID: 'test-part', resourceName: 'test-gripper' }

const renderSubject = () =>
	render(InWidgetsProvider, { props: { component: Subject, props: PROPS } })

const open = () => screen.getByRole('button', { name: 'Open' })
const grab = () => screen.getByRole('button', { name: 'Grab' })
const statusLine = () => screen.getByTestId('status-line')

const hasBusyCue = (button: HTMLElement) => button.querySelector('[aria-hidden="true"]') !== null

const grabWidgetButton = () => {
	const group = screen.getByRole('group', { name: 'Open and Grab' })
	const button = screen
		.getAllByRole('button', { name: 'Grab' })
		.find((candidate) => !group.contains(candidate))
	if (button === undefined) throw new Error('The Grab widget drew no Grab button')
	return button
}

describe('Gripper Open / Grab control', () => {
	it('renders one heading naming both methods', () => {
		renderSubject()

		expect(screen.getByRole('heading', { name: 'Open / Grab' })).toBeInTheDocument()
	})

	it.each([
		{ method: 'open', name: 'Open' },
		{ method: 'grab', name: 'Grab' },
	])('sends $method with no arguments when $name is clicked', async ({ method, name }) => {
		renderSubject()

		await userEvent.click(screen.getByRole('button', { name }))

		expect(mutationCalls()).toHaveLength(1)
		expect(mutationCall(method)).toMatchObject({
			args: [],
			name: 'test-gripper',
			partID: 'test-part',
		})
	})

	it('shows the busy cue on Open only while Open is in flight', async () => {
		renderSubject()

		await userEvent.click(open())

		expect(hasBusyCue(open()), 'Open').toBe(true)
		expect(hasBusyCue(grab()), 'Grab').toBe(false)
	})

	it.each(['Open', 'Grab'])('holds %s back with a reason while Open is in flight', async (name) => {
		renderSubject()

		await userEvent.click(open())

		const button = screen.getByRole('button', { name })
		expect(button).toBeDisabled()
		expect(button).not.toHaveAttribute('disabled')
		expect(button).not.toHaveAttribute('aria-busy')
		expect(button).toHaveAccessibleDescription(BUSY_REASON)
	})

	it('reads Opening while Open is in flight, then Opened', async () => {
		renderSubject()

		await userEvent.click(open())
		expect(statusLine()).toHaveTextContent('Opening')

		await mutationCall('open').resolve()

		await vi.waitFor(() => {
			expect(statusLine()).toHaveTextContent('Opened')
		})
	})

	it('sends nothing for a Grab press while Open is in flight, then or after', async () => {
		renderSubject()

		await userEvent.click(open())
		await userEvent.click(grab())
		await mutationCall('open').resolve()

		expect(mutationCalls().map((call) => call.method)).toEqual(['open'])
		expect(grab()).toBeEnabled()
	})

	it('sends nothing for an Open press while Grab is in flight', async () => {
		renderSubject()

		await userEvent.click(grab())
		await userEvent.click(open())
		await mutationCall('grab').resolve()

		expect(mutationCalls().map((call) => call.method)).toEqual(['grab'])
	})

	it('shows no busy cue on Open when another widget moves the gripper after an Open', async () => {
		render(InWidgetsProvider, {
			props: { component: [Subject, GrabWidget], props: PROPS },
		})
		await userEvent.click(open())
		await mutationCall('open').resolve()

		await userEvent.click(grabWidgetButton())

		expect(open()).toBeDisabled()
		expect(hasBusyCue(open())).toBe(false)
	})

	it('lets Grab be pressed after Open fails', async () => {
		renderSubject()
		await userEvent.click(open())
		await mutationCall('open').reject(new Error('open failed'))

		await userEvent.click(grab())

		expect(mutationCalls().map((call) => call.method)).toEqual(['open', 'grab'])
	})

	it.each([
		{ method: 'open', button: 'Open', settles: 'resolve', text: 'Opened' },
		{ method: 'open', button: 'Open', settles: 'reject', text: 'Open failed' },
		{ method: 'grab', button: 'Grab', settles: 'resolve', text: 'Grab finished' },
		{ method: 'grab', button: 'Grab', settles: 'reject', text: 'Grab failed' },
	])('reads $text when $method $settles', async ({ method, button, settles, text }) => {
		renderSubject()
		await userEvent.click(screen.getByRole('button', { name: button }))

		const call = mutationCall(method)
		await (settles === 'resolve' ? call.resolve() : call.reject(new Error(`${method} failed`)))

		await vi.waitFor(() => {
			expect(statusLine()).toHaveTextContent(text)
		})
	})

	it('clears the result on the next press', async () => {
		renderSubject()
		await userEvent.click(grab())
		await mutationCall('grab').resolve()
		await vi.waitFor(() => {
			expect(statusLine()).toHaveTextContent('Grab finished')
		})

		await userEvent.click(open())

		expect(statusLine()).toHaveTextContent('Opening')
	})

	it.each([
		{ method: 'open', button: 'Open' },
		{ method: 'grab', button: 'Grab' },
	])('shows a $method error in the section indicator', async ({ method, button }) => {
		renderSubject()
		await userEvent.click(screen.getByRole('button', { name: button }))

		await mutationCall(method).reject(new Error(`${method} failed`))

		expect(
			screen.getByRole('button', { name: 'Open / Grab: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})
})

describe('Gripper Open / Grab control in a 320 px pane', () => {
	it('does not scroll horizontally after Grab finished', async () => {
		const { pane, root } = await renderInPane(Subject)
		await fireEvent.click(within(root).getByRole('button', { name: 'Grab' }))
		await mutationCall('grab').resolve()

		await vi.waitFor(() => {
			expect(within(root).getByTestId('status-line')).toHaveTextContent('Grab finished')
		})
		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
