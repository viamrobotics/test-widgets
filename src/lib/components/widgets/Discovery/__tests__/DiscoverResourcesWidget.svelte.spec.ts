import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { DiscoveryClient } from '@viamrobotics/sdk'
import { isWholeRightOf } from '#lib/components/__tests__/fixtures/is-whole-right-of.js'
import { shownStatusText, statusText } from '#lib/components/__tests__/fixtures/locators.js'
import { renderInPane } from '#lib/components/__tests__/fixtures/render-in-pane.js'
import {
	holdRefetches,
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import Subject from '../DiscoverResourcesWidget.svelte'
import { makeConfig } from './fixtures/discoveries-config'
import Pane from './fixtures/DiscoverResourcesPane.svelte'
import { stageDiscovery } from './fixtures/stage-discovery.ts'
import { lastCopied, stubClipboard } from './fixtures/stub-clipboard.ts'

const camera = 'rdk:component:camera'

function stageFailure() {
	stageQuery(DiscoveryClient, 'discoverResources', { error: new Error('module crashed') })
}

function fetches() {
	return queryRequest('discoverResources').fetches
}

function alphaAndZeta() {
	return [
		makeConfig('zeta', camera, 'v:c:z', { width_px: 640 }),
		makeConfig('alpha', camera, 'v:c:a', { nested: { deep: 1 } }),
	]
}

function renderSubject() {
	return render(Pane, { props: { widget: Subject } })
}

function pressDiscover() {
	return userEvent.click(screen.getByRole('button', { name: 'Discover resources' }))
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Discovery DiscoverResources widget', () => {
	it('does not fetch until Discover resources is pressed', () => {
		renderSubject()

		expect(queryRequest('discoverResources').options).toMatchObject({
			enabled: false,
			refetchInterval: false,
		})

		expect(fetches()).toBe(0)
	})

	it('reads - for Found before a discovery', () => {
		renderSubject()

		expect(within(screen.getByRole('group', { name: 'Found' })).getByText('-')).toBeInTheDocument()
	})

	it('shows the number of discovered resources in Found', async () => {
		stageDiscovery([makeConfig('b', camera, 'v:c:b'), makeConfig('a', camera, 'v:c:a')])
		renderSubject()

		await pressDiscover()

		expect(within(screen.getByRole('group', { name: 'Found' })).getByText('2')).toBeInTheDocument()
	})

	it('asks the discovery service once when Discover resources is pressed', async () => {
		renderSubject()

		await pressDiscover()

		expect(fetches()).toBe(1)
	})

	it('holds the button back with its reason while a discovery is in flight', async () => {
		stageDiscovery(alphaAndZeta())
		renderSubject()
		await pressDiscover()
		holdRefetches('discoverResources')
		await pressDiscover()

		const button = screen.getByRole('button', { name: 'Discover resources' })

		expect(button).toBeDisabled()
		expect(button).not.toHaveAttribute('disabled')
		expect(button).not.toHaveAttribute('aria-busy')
		expect(button).toHaveAccessibleDescription('Wait for the discovery in flight to finish.')
	})

	it('drops a press while a discovery is in flight', async () => {
		stageDiscovery(alphaAndZeta())
		renderSubject()
		await pressDiscover()
		holdRefetches('discoverResources')
		await pressDiscover()
		const before = fetches()

		await pressDiscover()

		expect(fetches()).toBe(before)
	})

	it('shows dots on the button only while a discovery is in flight', async () => {
		stageDiscovery(alphaAndZeta())
		renderSubject()
		await pressDiscover()
		const button = screen.getByRole('button', { name: 'Discover resources' })
		expect(button.querySelector('.progress-dots')).not.toBeInTheDocument()
		holdRefetches('discoverResources')

		await pressDiscover()

		expect(button.querySelector('.progress-dots')).toBeInTheDocument()
		expect(statusText()).toBe('Discovering.')
		expect(shownStatusText()).toBe('')
	})

	it('shows a failure whole on the row of its button', async () => {
		stageFailure()
		await renderInPane(Subject, { partID: 'test-part', resourceName: 'test-discovery' })

		await pressDiscover()

		await expect.poll(statusText).toBe('Discovery failed')
		expect(
			isWholeRightOf(
				screen.getByTestId('status-line'),
				screen.getByRole('button', { name: 'Discover resources' })
			)
		).toBe(true)
	})

	it('says the discovery failed', async () => {
		stageFailure()
		renderSubject()

		await pressDiscover()

		await expect.poll(statusText).toBe('Discovery failed')
	})

	it('clears the failure line on the next press', async () => {
		stageFailure()
		renderSubject()
		await pressDiscover()
		await expect.poll(statusText).toBe('Discovery failed')
		stageDiscovery([])

		await pressDiscover()

		await expect.poll(statusText).toBe('Discovery finished.')
		expect(shownStatusText()).toBe('')
	})

	it('hides its failure while another widget runs the same discovery', async () => {
		stageFailure()
		renderSubject()
		await pressDiscover()
		await expect.poll(() => shownStatusText()).toBe('Discovery failed')

		stageQuery(DiscoveryClient, 'discoverResources', { data: alphaAndZeta(), refetching: true })

		await expect.poll(statusText).toBe('Discovering.')
		expect(shownStatusText()).toBe('')
	})

	it('does not show a failure against another discovery service', async () => {
		stageFailure()
		const { rerender } = renderSubject()
		await pressDiscover()
		await expect.poll(statusText).toBe('Discovery failed')

		await rerender({ widget: Subject, resourceName: 'other-discovery' })

		expect(statusText()).toBe('')
	})

	it('does not show a failure against another part', async () => {
		stageFailure()
		const { rerender } = renderSubject()
		await pressDiscover()
		await expect.poll(statusText).toBe('Discovery failed')

		await rerender({ widget: Subject, partID: 'other-part' })

		expect(statusText()).toBe('')
	})

	it('lists one folder per config sorted by name', async () => {
		stageDiscovery(alphaAndZeta())
		renderSubject()

		await pressDiscover()

		expect(
			screen
				.getAllByRole('button', { name: /^(alpha|zeta)$/u })
				.map((button) => button.textContent.trim())
		).toEqual(['alpha', 'zeta'])
	})

	it('shows the API and model of a config in its open folder', async () => {
		stageDiscovery(alphaAndZeta())
		renderSubject()

		await pressDiscover()

		expect(screen.getByText(camera)).toBeInTheDocument()
		expect(screen.getByText('v:c:a')).toBeInTheDocument()
	})

	it('shows the attributes of a config as code in its open folder', async () => {
		stageDiscovery(alphaAndZeta())
		renderSubject()

		await pressDiscover()

		expect(JSON.parse(screen.getByRole('code').textContent)).toEqual({
			attributes: { nested: { deep: 1 } },
		})
	})

	it('opens only the first folder', async () => {
		stageDiscovery(alphaAndZeta())
		renderSubject()

		await pressDiscover()

		expect(screen.getByRole('button', { name: 'alpha' })).toHaveAttribute('aria-expanded', 'true')
		expect(screen.getByRole('button', { name: 'zeta' })).toHaveAttribute('aria-expanded', 'false')
	})

	it('copies every config, sorted by name, as one array from Copy JSON', async () => {
		stageDiscovery(alphaAndZeta())
		const writeText = stubClipboard()
		renderSubject()
		await pressDiscover()

		await userEvent.click(screen.getByRole('button', { name: 'Copy JSON' }))

		expect(lastCopied(writeText)).toEqual([
			{ name: 'alpha', api: camera, model: 'v:c:a', attributes: { nested: { deep: 1 } } },
			{ name: 'zeta', api: camera, model: 'v:c:z', attributes: { width_px: 640 } },
		])
	})

	it('reads No resources discovered when none are found', async () => {
		stageDiscovery([])
		renderSubject()

		await pressDiscover()

		expect(screen.getByText('No resources discovered')).toBeInTheDocument()
		expect(within(screen.getByRole('group', { name: 'Found' })).getByText('0')).toBeInTheDocument()
		expect(screen.queryByRole('button', { name: 'Copy JSON' })).not.toBeInTheDocument()
	})

	it('keeps the root and the pane within 320 px with a long name', async () => {
		stageDiscovery([
			makeConfig(
				'webcam-usb-1-with-a-very-long-discovered-name-that-keeps-going',
				camera,
				'v:c:w',
				{
					calibration_file:
						'/home/viam/.viam/calibration/realsense-d435-front-left-2026-11-01.json',
				}
			),
		])

		const { container } = renderSubject()
		await pressDiscover()
		await screen.findByRole('code')
		await document.fonts.ready

		const pane = screen.getByTestId('pane')
		const root = pane.firstElementChild ?? container
		expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth).toBeLessThanOrEqual(pane.clientWidth)
	})
})
