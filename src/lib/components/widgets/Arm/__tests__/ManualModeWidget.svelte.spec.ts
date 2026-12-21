import { cleanup, fireEvent, render, screen } from '@testing-library/svelte'
import { armApi, ArmClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import { statusText } from '#lib/components/__tests__/fixtures/locators.js'
import {
	mutationCall,
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { tick } from 'svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../ManualModeWidget.svelte'
import SetManualModeWidget from '../SetManualModeWidget.svelte'
import { enableAfterField, enabledForField } from './fixtures/manual-mode-field-locators'

const WIDE_PANE_WIDTH_PX = 640

const CONTAINER_THRESHOLD_PX = 584

const MIDLINE_TOLERANCE_PX = 2

const LONGEST_SECONDS = '3600'

function stageManualMode({
	supportManualMode = true,
	manualMode = false,
}: { supportManualMode?: boolean; manualMode?: boolean } = {}) {
	stageQuery(ArmClient, 'getProperties', {
		data: new armApi.GetPropertiesResponse({ supportManualMode }),
	})

	stageQuery(ArmClient, 'getManualMode', { data: manualMode })
}

function renderSubject() {
	render(InWidgetsProvider, {
		props: { component: Subject, props: { partID: 'test-part', resourceName: 'test-arm' } },
	})
}

async function enterWidestState() {
	await fireEvent.input(enabledForField(), { target: { value: LONGEST_SECONDS } })
	await fireEvent.input(enableAfterField(), { target: { value: LONGEST_SECONDS } })
	await fireEvent.click(screen.getByRole('button', { name: 'Enter' }))
}

function middle(element: HTMLElement) {
	const { top, height } = element.getBoundingClientRect()
	return top + height / 2
}

function containerOf(root: HTMLElement) {
	const container = root.querySelector(String.raw`.\@container`)
	if (!(container instanceof HTMLElement)) throw new Error('The widget drew no container')
	return container
}

async function renderAtContainerWidth(paneWidthFor: (paddingPx: number) => number) {
	stageManualMode()
	const probe = await renderInPane(Subject, { width: WIDE_PANE_WIDTH_PX })
	const paddingPx = probe.pane.clientWidth - containerOf(probe.root).clientWidth
	cleanup()
	const rendered = await renderInPane(Subject, { width: paneWidthFor(paddingPx) })
	await enterWidestState()
	return { ...rendered, container: containerOf(rendered.root) }
}
vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Arm ManualModeWidget', () => {
	beforeEach(() => {
		localStorage.clear()
		vi.useFakeTimers()
	})

	afterEach(() => {
		vi.useRealTimers()
	})

	it('says manual mode is not supported when the arm does not support it', () => {
		stageManualMode({ supportManualMode: false })

		renderSubject()

		expect(screen.getByText('This arm does not support manual mode.')).toBeInTheDocument()
	})

	it('renders no controls when the arm does not support manual mode', () => {
		stageManualMode({ supportManualMode: false })

		renderSubject()

		expect(screen.queryByRole('button', { name: 'Enter' })).not.toBeInTheDocument()
	})

	it('reads getProperties once', () => {
		stageManualMode()

		renderSubject()

		expect(queryRequest('getProperties').options.refetchInterval).toBe(false)
	})

	it('draws the loading bar while the properties load', () => {
		stageQuery(ArmClient, 'getProperties', {})

		renderSubject()

		expect(screen.getByRole('progressbar')).toHaveAccessibleName('Loading')
	})

	it('draws no unsupported hint while the properties load', () => {
		stageQuery(ArmClient, 'getProperties', {})

		renderSubject()

		expect(screen.queryByText('This arm does not support manual mode.')).not.toBeInTheDocument()
	})

	it('shows a failed properties read in the section error indicator', () => {
		stageQuery(ArmClient, 'getProperties', { error: new Error('properties unreadable') })

		renderSubject()

		expect(
			screen.getByRole('button', { name: 'SetManualMode: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})

	it('renders the manual mode controls when the arm supports it', () => {
		stageManualMode()

		renderSubject()

		expect(screen.getByText('SetManualMode')).toBeInTheDocument()
		expect(screen.getByRole('button', { name: 'Enter' })).toBeInTheDocument()
	})

	it('holds back Enter and Exit while a SetManualMode call for the same arm is in flight', async () => {
		stageManualMode({ manualMode: true })
		render(InWidgetsProvider, {
			props: {
				component: [Subject, SetManualModeWidget],
				props: { partID: 'test-part', resourceName: 'test-arm' },
			},
		})

		await fireEvent.click(screen.getByRole('button', { name: 'Set manual mode' }))

		const reason = 'Wait for the manual mode change in flight to finish.'
		expect(screen.getByRole('button', { name: 'Exit' })).toHaveAttribute('aria-disabled', 'true')
		expect(screen.getByRole('button', { name: 'Exit' })).toHaveAccessibleDescription(reason)
		expect(screen.getByRole('button', { name: 'Enter' })).toHaveAttribute('aria-disabled', 'true')
		expect(screen.getByRole('button', { name: 'Enter' })).toHaveAccessibleDescription(reason)
	})

	it.each([
		{ isSupported: true, enabled: true, fetches: 4 },
		{ isSupported: false, enabled: false, fetches: 0 },
	])(
		'asks getManualMode with enabled $enabled and refetchInterval 1000 when supported is $isSupported',
		async ({ isSupported, enabled, fetches }) => {
			stageManualMode({ supportManualMode: isSupported })

			renderSubject()
			await vi.advanceTimersByTimeAsync(3000)

			expect(queryRequest('getManualMode').options).toMatchObject({
				refetchInterval: 1000,
				enabled,
			})

			expect(queryRequest('getManualMode').fetches).toBe(fetches)
		}
	)

	it('stops polling getManualMode on Pause', async () => {
		stageManualMode()
		renderSubject()

		await fireEvent.click(screen.getByRole('button', { name: 'Pause' }))
		const fetchesAtPause = queryRequest('getManualMode').fetches
		await vi.advanceTimersByTimeAsync(3000)

		expect(queryRequest('getManualMode').options.refetchInterval).toBe(false)
		expect(queryRequest('getManualMode').fetches).toBe(fetchesAtPause)
	})

	it('refetches getManualMode on Refresh', async () => {
		stageManualMode()
		renderSubject()
		await fireEvent.click(screen.getByRole('button', { name: 'Pause' }))
		const fetchesBeforeRefresh = queryRequest('getManualMode').fetches

		await fireEvent.click(screen.getByRole('button', { name: 'Refresh' }))

		expect(queryRequest('getManualMode').fetches).toBe(fetchesBeforeRefresh + 1)
	})

	it('sends setManualMode(true, 90) when Enter counts down to 0', async () => {
		stageManualMode()
		renderSubject()

		await fireEvent.input(enableAfterField(), { target: { value: '0' } })
		await fireEvent.click(screen.getByRole('button', { name: 'Enter' }))

		expect(mutationCall('setManualMode').args).toEqual([true, 90])
	})

	it('sends setManualMode(false, 0) when Exit is pressed in manual mode', async () => {
		stageManualMode({ manualMode: true })
		renderSubject()

		await fireEvent.click(screen.getByRole('button', { name: 'Exit' }))

		expect(mutationCall('setManualMode').args).toEqual([false, 0])
	})

	it('shows the failure in the section error indicator when setManualMode fails', async () => {
		stageManualMode({ manualMode: true })
		renderSubject()
		await fireEvent.click(screen.getByRole('button', { name: 'Exit' }))

		await mutationCall('setManualMode').reject(new Error('arm refused manual mode'))

		expect(
			screen.getByRole('button', { name: 'SetManualMode: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})

	it('writes "Set manual mode failed" to the status line when setManualMode rejects', async () => {
		stageManualMode({ manualMode: true })
		renderSubject()
		await fireEvent.click(screen.getByRole('button', { name: 'Exit' }))

		await mutationCall('setManualMode').reject(new Error('arm refused manual mode'))
		await tick()

		expect(statusText()).toBe('Set manual mode failed')
	})

	it('shows manual mode on from the polled state', () => {
		stageManualMode({ manualMode: true })

		renderSubject()

		expect(screen.getByText('Manual mode')).toBeInTheDocument()
	})
})

describe('Arm ManualModeWidget layout', () => {
	it('does not scroll horizontally in a 320 px pane', async () => {
		stageManualMode()
		const { pane, root } = await renderInPane(Subject)
		await enterWidestState()

		expect(screen.getByRole('button', { name: /Enabling in/u })).toBeInTheDocument()
		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})

	it('draws Enter, Exit, the timing group, and the status in one row at the container breakpoint', async () => {
		stageManualMode()
		await renderInPane(Subject, { width: WIDE_PANE_WIDTH_PX })

		const enter = screen.getByRole('button', { name: 'Enter' })
		const timing = screen.getByRole('group', { name: 'Manual mode timing' })
		const status = screen.getByText('Disabled')

		await expect
			.poll(() => Math.abs(middle(timing) - middle(enter)), {
				message: 'timing midline against Enter',
			})
			.toBeLessThan(MIDLINE_TOLERANCE_PX)

		expect(Math.abs(middle(status) - middle(enter)), 'status midline against Enter').toBeLessThan(
			MIDLINE_TOLERANCE_PX
		)
	})

	it.each([
		{ description: 'a 640 px pane', paneWidthFor: () => WIDE_PANE_WIDTH_PX },
		{
			description: 'a container of exactly the 584 px breakpoint',
			paneWidthFor: (paddingPx: number) => CONTAINER_THRESHOLD_PX + paddingPx,
		},
	])('does not scroll horizontally in $description', async ({ paneWidthFor }) => {
		const { pane, root, container } = await renderAtContainerWidth(paneWidthFor)

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
		expect(container.scrollWidth, 'container').toBeLessThanOrEqual(container.clientWidth)
	})

	it('measures the breakpoint pane at exactly the 584 px container', async () => {
		const { container } = await renderAtContainerWidth(
			(paddingPx) => CONTAINER_THRESHOLD_PX + paddingPx
		)

		expect(container.clientWidth, 'the @[584px] breakpoint in ManualMode.svelte').toBe(
			CONTAINER_THRESHOLD_PX
		)
	})

	it('shows the longest allowed duration in full', async () => {
		stageManualMode()
		await renderInPane(Subject, { width: WIDE_PANE_WIDTH_PX })
		const field = enabledForField()

		await fireEvent.input(field, { target: { value: LONGEST_SECONDS } })

		expect(field).toHaveValue(Number(LONGEST_SECONDS))
		expect(field.scrollWidth, 'input text').toBeLessThanOrEqual(field.clientWidth)
	})
})
