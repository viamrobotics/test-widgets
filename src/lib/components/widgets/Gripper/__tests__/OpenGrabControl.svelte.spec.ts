import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import { isShowingProgress } from '#lib/components/__tests__/fixtures/is-showing-progress.js'
import { isWholeRightOf } from '#lib/components/__tests__/fixtures/is-whole-right-of.js'
import {
	shownStatusText,
	statusLine,
	statusText,
} from '#lib/components/__tests__/fixtures/locators.js'
import {
	mutationCall,
	mutationCalls,
	mutationMethods,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import GrabWidget from '../GrabWidget.svelte'
import Subject from '../OpenGrabControl.svelte'
import { grab, open } from './fixtures/gripper-buttons'

const BUSY_REASON = 'Wait for the gripper to finish moving.'

const props = { partID: 'test-part', resourceName: 'test-gripper' }

function renderSubject() {
	render(InWidgetsProvider, { props: { component: Subject, props } })
}

function grabWidgetButton() {
	const group = screen.getByRole('group', { name: 'Open and Grab' })
	const button = screen
		.getAllByRole('button', { name: 'Grab' })
		.find((candidate) => !group.contains(candidate))

	if (button === undefined) throw new Error('The Grab widget drew no Grab button')
	return button
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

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

		expect(isShowingProgress(open()), 'Open').toBe(true)
		expect(isShowingProgress(grab()), 'Grab').toBe(false)
	})

	it('keeps each button in place while Open is in flight', async () => {
		await renderInPane(Subject)
		const measure = () => [open(), grab()].map((button) => button.getBoundingClientRect().toJSON())
		const before = measure()

		await userEvent.click(open())

		expect(isShowingProgress(open())).toBe(true)
		expect(measure()).toEqual(before)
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

	it.each([
		{ method: 'open', name: 'Open', done: 'Opened' },
		{ method: 'grab', name: 'Grab', done: 'Grab finished' },
	])(
		'shows progress on $name until it succeeds, and tells only a screen reader it is done',
		async ({ method, name, done }) => {
			renderSubject()
			const button = screen.getByRole('button', { name })
			await userEvent.click(button)
			expect(isShowingProgress(button)).toBe(true)

			await mutationCall(method).resolve()

			await vi.waitFor(() => {
				expect(isShowingProgress(button)).toBe(false)
			})
			await expect.poll(statusText).toBe(done)
			expect(shownStatusText()).toBe('')
		}
	)

	it('sends nothing for a Grab press while Open is in flight, then or after', async () => {
		renderSubject()

		await userEvent.click(open())
		await userEvent.click(grab())
		await mutationCall('open').resolve()

		expect(mutationMethods()).toEqual(['open'])
		expect(grab()).toBeEnabled()
	})

	it('sends nothing for an Open press while Grab is in flight', async () => {
		renderSubject()

		await userEvent.click(grab())
		await userEvent.click(open())
		await mutationCall('grab').resolve()

		expect(mutationMethods()).toEqual(['grab'])
	})

	it('shows no busy cue on Open when another widget moves the gripper after an Open', async () => {
		render(InWidgetsProvider, {
			props: { component: [Subject, GrabWidget], props },
		})

		await userEvent.click(open())
		await mutationCall('open').resolve()

		await userEvent.click(grabWidgetButton())

		expect(open()).toBeDisabled()
		expect(isShowingProgress(open())).toBe(false)
	})

	it('lets Grab be pressed after Open fails', async () => {
		renderSubject()
		await userEvent.click(open())
		await mutationCall('open').reject(new Error('open failed'))

		await userEvent.click(grab())

		expect(mutationMethods()).toEqual(['open', 'grab'])
	})

	it.each([
		{ method: 'open', button: 'Open', text: 'Open failed' },
		{ method: 'grab', button: 'Grab', text: 'Grab failed' },
	])('reads $text in red when $method fails', async ({ method, button, text }) => {
		renderSubject()
		await userEvent.click(screen.getByRole('button', { name: button }))

		await mutationCall(method).reject(new Error(`${method} failed`))

		await vi.waitFor(() => {
			expect(statusLine()).toHaveTextContent(text)
			expect(statusLine()).toHaveClass('text-danger-dark')
		})
	})

	it('clears a failure on the next press', async () => {
		renderSubject()
		await userEvent.click(grab())
		await mutationCall('grab').reject(new Error('refused'))
		await vi.waitFor(() => {
			expect(statusLine()).toHaveTextContent('Grab failed')
		})

		await userEvent.click(open())

		expect(shownStatusText()).toBe('')
		expect(statusLine()).not.toHaveClass('text-danger-dark')
	})

	it.each([
		{ method: 'open', button: 'Open' },
		{ method: 'grab', button: 'Grab' },
	])('shows a $method error in the section indicator', async ({ method, button }) => {
		renderSubject()
		await userEvent.click(screen.getByRole('button', { name: button }))

		await mutationCall(method).reject(new Error(`${method} failed`))

		expect(
			screen.getByRole('button', { name: 'Open / Grab: 1 error, show details' })
		).toBeInTheDocument()
	})
})

describe('Gripper Open / Grab control in a 320 px pane', () => {
	it('does not scroll horizontally after Grab fails', async () => {
		const { pane, root } = await renderInPane(Subject)
		await fireEvent.click(within(root).getByRole('button', { name: 'Grab' }))
		await mutationCall('grab').reject(new Error('refused'))

		await vi.waitFor(() => {
			expect(within(root).getByTestId('status-line')).toHaveTextContent('Grab failed')
		})

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})

describe('Gripper Open / Grab status in a 320 px pane', () => {
	it('shows a failure whole on the row of its button', async () => {
		await renderInPane(Subject)
		await userEvent.click(open())

		await mutationCall('open').reject(new Error('refused'))

		await waitFor(() => {
			expect(screen.getByTestId('status-line').textContent.trim()).toMatch(/failed$/u)
		})

		expect(isWholeRightOf(screen.getByTestId('status-line'), open())).toBe(true)
	})
})
