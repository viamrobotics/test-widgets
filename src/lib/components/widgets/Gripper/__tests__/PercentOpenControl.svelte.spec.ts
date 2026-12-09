import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { GripperClient, GripperProperties } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import { statusLine, statusText, stopButton } from '#lib/components/__tests__/fixtures/locators.js'
import {
	mutationArgs,
	mutationCall,
	mutationMethods,
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import OpenGrabControl from '../OpenGrabControl.svelte'
import Subject from '../PercentOpenControl.svelte'
import StopWidget from '../StopWidget.svelte'
import { open } from './fixtures/gripper-buttons'

const BUSY_REASON = 'Wait for the gripper to finish moving.'

const props = { partID: 'test-part', resourceName: 'test-gripper' }

function renderSubject() {
	render(InWidgetsProvider, { props: { component: Subject, props } })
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
	const range = screen.getByRole('slider', { name: 'Percent open' })
	if (!(range instanceof HTMLInputElement)) throw new Error('The slider is not an input')
	return range
}

function currentReadout() {
	return screen.getByRole('group', { name: 'Current' })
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
		stageSupport(true)
		stageQuery(GripperClient, 'getPercentOpen', { data: 0.42 })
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

	it('heads the section with SetPercentOpen and GetPercentOpen', () => {
		renderSubject()

		expect(
			screen.getByRole('heading', { name: 'SetPercentOpen / GetPercentOpen' })
		).toBeInTheDocument()
	})

	it('polls getPercentOpen every 500 ms', () => {
		renderSubject()

		expect(queryRequest('getPercentOpen').options.refetchInterval).toBe(500)
	})

	it('places the thumb and the readout at the live 42%', () => {
		renderSubject()

		expect(slider().valueAsNumber).toBe(42)
		expect(currentReadout()).toHaveTextContent('42 %')
	})

	it('sends nothing while the thumb is dragged, and the fraction on release', async () => {
		renderSubject()

		await fireEvent.input(slider(), { target: { value: '80' } })
		expect(mutationArgs()).toEqual([])

		await fireEvent.change(slider())

		expect(mutationCall('setPercentOpen').args).toEqual([0.8])
	})

	it('shows Moving to 80% while the call is in flight', async () => {
		renderSubject()

		await releaseAt(80)

		expect(statusLine()).toHaveTextContent('Moving to 80%')
	})

	it('sends only the first and the last value chosen while a call is in flight', async () => {
		renderSubject()
		await releaseAt(10)
		await releaseAt(20)
		await releaseAt(30)

		expect(mutationArgs()).toEqual([[0.1]])
		expect(statusLine()).toHaveTextContent('Moving to 10%, then 30%')

		await mutationCall('setPercentOpen').resolve()

		await expect.poll(() => mutationArgs()).toEqual([[0.1], [0.3]])
		await mutationCall('setPercentOpen').resolve()
		await expect.poll(() => statusText()).toBe('')
		expect(mutationArgs()).toEqual([[0.1], [0.3]])
	})

	it('keeps the slider enabled while its own call is in flight', async () => {
		renderSubject()

		await releaseAt(80)

		expect(slider()).not.toHaveAttribute('aria-disabled')
	})

	it('returns the thumb to the live position when the call returns', async () => {
		renderSubject()
		await releaseAt(80)

		await mutationCall('setPercentOpen').resolve()

		await expect.poll(() => slider().valueAsNumber).toBe(42)
	})

	it('reads Set percent open failed when the call fails', async () => {
		renderSubject()
		await releaseAt(80)

		await mutationCall('setPercentOpen').reject(new Error('gripper jammed'))

		await expect.poll(() => statusText()).toBe('Set percent open failed')
	})

	it('names the failed call in the section error indicator', async () => {
		renderSubject()
		await releaseAt(80)

		await mutationCall('setPercentOpen').reject(new Error('gripper jammed'))

		expect(
			screen.getByRole('button', { name: 'Percent open: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})

	describe('beside Open / Grab', () => {
		it('holds the slider back with a reason while Open is in flight', async () => {
			renderWith(OpenGrabControl)

			await userEvent.click(open())

			expect(slider()).toHaveAttribute('aria-disabled', 'true')
			expect(slider()).toHaveAccessibleDescription(BUSY_REASON)
		})

		it('sends nothing for a release while Open is in flight', async () => {
			renderWith(OpenGrabControl)
			await userEvent.click(open())

			await fireEvent.change(slider(), { target: { value: '80' } })
			await mutationCall('open').resolve()

			expect(mutationMethods()).toEqual(['open'])
		})

		it('holds Open back while a value waits behind the call in flight', async () => {
			renderWith(OpenGrabControl)
			await releaseAt(10)
			await releaseAt(30)

			await mutationCall('setPercentOpen').resolve()
			await expect.poll(() => mutationArgs()).toEqual([[0.1], [0.3]])

			expect(open()).toBeDisabled()
			expect(open()).toHaveAccessibleDescription(BUSY_REASON)
		})

		it('lets Open be pressed once the last value returns', async () => {
			renderWith(OpenGrabControl)
			await releaseAt(10)
			await mutationCall('setPercentOpen').resolve()
			await expect.poll(() => open()).toBeEnabled()

			await userEvent.click(open())

			expect(mutationMethods()).toEqual(['setPercentOpen', 'open'])
		})
	})

	describe('beside Stop', () => {
		it('sends Stop while its own call is in flight', async () => {
			renderWith(StopWidget)
			await releaseAt(80)

			await fireEvent.click(stopButton())

			expect(mutationMethods()).toEqual(['setPercentOpen', 'stop'])
		})

		it('drops the waiting value on Stop, so nothing is sent after it', async () => {
			renderWith(StopWidget)
			await releaseAt(10)
			await releaseAt(30)

			await fireEvent.click(stopButton())
			await mutationCall('setPercentOpen').resolve()

			await expect.poll(() => statusText()).toBe('')
			expect(mutationMethods()).toEqual(['setPercentOpen', 'stop'])
		})
	})
})
