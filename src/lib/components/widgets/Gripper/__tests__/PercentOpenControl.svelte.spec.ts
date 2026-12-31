import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { GripperClient, GripperProperties } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import { expectHeldBack } from '#lib/components/__tests__/fixtures/expect-held-back.js'
import { settle } from '#lib/components/__tests__/fixtures/fake-timers.js'
import { waitOutDebounce } from '#lib/components/__tests__/fixtures/jog-queue-timers.js'
import { statusLine, statusText, stopButton } from '#lib/components/__tests__/fixtures/locators.js'
import {
	mutationArgs,
	mutationCall,
	mutationMethods,
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import OpenGrabControl from '../OpenGrabControl.svelte'
import Subject from '../PercentOpenControl.svelte'
import StopWidget from '../StopWidget.svelte'
import { open } from './fixtures/gripper-buttons'

const BUSY_REASON = 'Wait for the move in flight to finish.'

const props = { partID: 'test-part', resourceName: 'test-gripper' }

let user: ReturnType<typeof userEvent.setup>

function renderSubject() {
	return render(InWidgetsProvider, { props: { component: Subject, props } })
}

function renderWith(...others: (typeof OpenGrabControl | typeof StopWidget)[]) {
	render(InWidgetsProvider, { props: { component: [Subject, ...others], props } })
}

function stageSupport(percentOpenSupported: boolean) {
	stageQuery(GripperClient, 'getProperties', {
		data: new GripperProperties({ percentOpenSupported }),
	})
}

function slider() {
	return screen.getByRole('slider', { name: 'Percent open' })
}

function increase() {
	return screen.getByRole('button', { name: /^\+5 %,/u })
}

async function releaseAt(percent: number) {
	await fireEvent.input(slider(), { target: { value: String(percent) } })
	await fireEvent.change(slider())
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Gripper Percent open control', () => {
	beforeEach(() => {
		vi.useFakeTimers()
		user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
		stageSupport(true)
		stageQuery(GripperClient, 'getPercentOpen', { data: 0.42 })
	})

	afterEach(() => {
		vi.useRealTimers()
	})

	describe('support', () => {
		it('renders nothing when the gripper does not support percent open', () => {
			stageSupport(false)

			renderSubject()

			expect(screen.queryByRole('slider')).not.toBeInTheDocument()
			expect(screen.queryByRole('heading')).not.toBeInTheDocument()
		})

		it('renders nothing, and no error, when getProperties fails', () => {
			stageQuery(GripperClient, 'getProperties', { error: new Error('unimplemented') })

			renderSubject()

			expect(screen.queryByRole('slider')).not.toBeInTheDocument()
			expect(screen.queryByRole('button')).not.toBeInTheDocument()
		})

		it('renders nothing while getProperties loads', () => {
			stageQuery(GripperClient, 'getProperties', {})

			renderSubject()

			expect(screen.queryByRole('slider')).not.toBeInTheDocument()
		})

		it('reads getProperties once, with no poll', () => {
			renderSubject()

			expect(queryRequest('getProperties').options.refetchInterval).toBe(false)
		})

		it('does not read getPercentOpen when percent open is unsupported', () => {
			stageSupport(false)

			renderSubject()

			expect(queryRequest('getPercentOpen').options.enabled).toBe(false)
		})
	})

	it('polls getPercentOpen every 500 ms', () => {
		renderSubject()

		expect(queryRequest('getPercentOpen').options.refetchInterval).toBe(500)
	})

	it('reads the live 42%', () => {
		renderSubject()

		expect(screen.getByRole('group', { name: 'Percent open' }).textContent).toContain('42')
	})

	it('sends nothing while the drag holds on', async () => {
		renderSubject()

		await fireEvent.input(slider(), { target: { value: '80' } })
		await waitOutDebounce()

		expect(mutationArgs()).toEqual([])
	})

	it('sends one call with the fraction once the drag lets go and the row goes quiet', async () => {
		renderSubject()

		await releaseAt(80)
		expect(mutationArgs()).toEqual([])
		await waitOutDebounce()

		expect(mutationArgs()).toEqual([[0.8]])
	})

	it('steps by 5% from the live opening', async () => {
		renderSubject()

		await user.click(increase())
		await waitOutDebounce()

		expect(mutationArgs()).toEqual([[0.47]])
	})

	it('shows Moving to 80% while the call is in flight', async () => {
		renderSubject()

		await releaseAt(80)
		await waitOutDebounce()

		expect(statusLine()).toHaveTextContent('Moving to 80%')
		expect(statusLine()).not.toHaveClass('text-danger-dark')
	})

	it('holds the slider back while its own call is in flight, and drops a drag then', async () => {
		renderSubject()
		await releaseAt(80)
		await waitOutDebounce()

		await releaseAt(30)
		await waitOutDebounce()
		expect(slider()).toHaveAccessibleDescription(BUSY_REASON)
		await mutationCall('setPercentOpen').resolve()
		await waitOutDebounce()

		expect(mutationArgs()).toEqual([[0.8]])
	})

	it('says on the row that a drag was not sent when Open moved the gripper first', async () => {
		renderWith(OpenGrabControl)
		await releaseAt(80)

		await user.click(open())
		await waitOutDebounce()

		expect(screen.getByTestId('jog-notice')).toHaveTextContent(
			'Not sent. The gripper was already moving.'
		)
		expect(screen.queryByTestId('jog-move')).not.toBeInTheDocument()
		expect(mutationMethods()).toEqual(['open'])
	})

	it('reads Set percent open failed, and sends nothing more, when the call fails', async () => {
		renderSubject()
		await releaseAt(80)
		await waitOutDebounce()

		await mutationCall('setPercentOpen').reject(new Error('gripper jammed'))
		await settle()

		expect(statusText()).toBe('Set percent open failed')
		expect(statusLine()).toHaveClass('text-danger-dark')
		expect(mutationArgs()).toEqual([[0.8]])
	})

	describe('after a read fails', () => {
		it('holds the stepper back with the reason, and sends nothing', async () => {
			stageQuery(GripperClient, 'getPercentOpen', { data: 0.42, error: new Error('unreachable') })
			renderSubject()

			await user.click(increase())
			await waitOutDebounce()

			expectHeldBack(increase(), "Can't read how far the gripper is open.")
			expect(mutationArgs()).toEqual([])
		})

		it('fails a step that was already queued, and sends nothing', async () => {
			renderSubject()
			await user.click(increase())

			stageQuery(GripperClient, 'getPercentOpen', { data: 0.42, error: new Error('unreachable') })
			await waitOutDebounce()

			expect(statusLine()).toHaveTextContent('Set percent open failed')
			expect(mutationArgs()).toEqual([])
		})
	})

	it('names the failed call in the section error indicator', async () => {
		renderSubject()
		await releaseAt(80)
		await waitOutDebounce()

		await mutationCall('setPercentOpen').reject(new Error('gripper jammed'))
		await settle()

		expect(
			screen.getByRole('button', { name: 'Percent open: 1 error, show details' })
		).toBeInTheDocument()
	})

	it('sends nothing after it unmounts', async () => {
		const { unmount } = renderSubject()
		await releaseAt(80)

		unmount()
		await waitOutDebounce()

		expect(mutationArgs()).toEqual([])
	})

	describe('beside Open / Grab', () => {
		it('holds the slider back with a reason while Open is in flight', async () => {
			renderWith(OpenGrabControl)

			await user.click(open())

			expect(slider()).toHaveAttribute('aria-disabled', 'true')
			expect(slider()).toHaveAccessibleDescription(BUSY_REASON)
		})

		it('sends nothing for a release while Open is in flight', async () => {
			renderWith(OpenGrabControl)
			await user.click(open())

			await releaseAt(80)
			await waitOutDebounce()
			await mutationCall('open').resolve()
			await waitOutDebounce()

			expect(mutationMethods()).toEqual(['open'])
		})

		it('holds Open back while its own call is in flight', async () => {
			renderWith(OpenGrabControl)
			await releaseAt(80)
			await waitOutDebounce()

			expect(open()).toBeDisabled()
		})
	})

	describe('beside Stop', () => {
		it('sends Stop while its own call is in flight', async () => {
			renderWith(StopWidget)
			await releaseAt(80)
			await waitOutDebounce()

			await fireEvent.click(stopButton())

			expect(mutationMethods()).toEqual(['setPercentOpen', 'stop'])
		})

		it('drops a target not yet sent on Stop', async () => {
			renderWith(StopWidget)
			await releaseAt(80)

			await fireEvent.click(stopButton())
			await waitOutDebounce()

			expect(mutationMethods()).toEqual(['stop'])
		})
	})
})
