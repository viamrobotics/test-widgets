import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { type appRobotApi, DiscoveryClient } from '@viamrobotics/sdk'
import {
	holdRefetches,
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import Subject from '../DiscoverResourcesWidget.svelte'
import { makeConfig } from './__fixtures__/discoveries-config'
import Pane from './__fixtures__/DiscoverResourcesPane.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const stageDiscovery = (data: appRobotApi.ComponentConfig[]) => {
	stageQuery(DiscoveryClient, 'discoverResources', { data })
}

const stageFailure = () => {
	stageQuery(DiscoveryClient, 'discoverResources', { error: new Error('module crashed') })
}

const fetches = () => queryRequest('discoverResources').fetches

const CAMERA = 'rdk:component:camera'

const alphaAndZeta = () => [
	makeConfig('zeta', CAMERA, 'v:c:z', { width_px: 640 }),
	makeConfig('alpha', CAMERA, 'v:c:a', { nested: { deep: 1 } }),
]

const renderSubject = () => render(Pane, { props: { widget: Subject } })

const pressDiscover = () =>
	userEvent.click(screen.getByRole('button', { name: 'Discover resources' }))

const statusText = () => screen.getByTestId('status-line').textContent.trim()

const stubClipboard = () => vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()

const lastCopied = (writeText: ReturnType<typeof stubClipboard>): unknown =>
	JSON.parse(String(writeText.mock.lastCall?.[0]))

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
		stageDiscovery([makeConfig('b', CAMERA, 'v:c:b'), makeConfig('a', CAMERA, 'v:c:a')])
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

	it('says Discovering resources. while a discovery is in flight', async () => {
		stageDiscovery(alphaAndZeta())
		renderSubject()
		await pressDiscover()
		holdRefetches('discoverResources')
		await pressDiscover()

		await expect.poll(statusText).toBe('Discovering resources.')
	})

	it('says the discovery failed', async () => {
		stageFailure()
		renderSubject()

		await pressDiscover()

		await expect.poll(statusText).toBe('Discover resources failed')
	})

	it('clears the failure line on the next press', async () => {
		stageFailure()
		renderSubject()
		await pressDiscover()
		await expect.poll(statusText).toBe('Discover resources failed')
		stageDiscovery([])

		await pressDiscover()

		await expect.poll(statusText).toBe('')
	})

	it('does not show a failure against another discovery service', async () => {
		stageFailure()
		const { rerender } = renderSubject()
		await pressDiscover()
		await expect.poll(statusText).toBe('Discover resources failed')

		await rerender({ widget: Subject, resourceName: 'other-discovery' })

		expect(statusText()).toBe('')
	})

	it('does not show a failure against another part', async () => {
		stageFailure()
		const { rerender } = renderSubject()
		await pressDiscover()
		await expect.poll(statusText).toBe('Discover resources failed')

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

		expect(screen.getByText(CAMERA)).toBeInTheDocument()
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

	it('copies the whole JSON of one result from its button', async () => {
		stageDiscovery(alphaAndZeta())
		const writeText = stubClipboard()
		renderSubject()
		await pressDiscover()

		await userEvent.click(screen.getByRole('button', { name: 'Copy alpha JSON' }))

		expect(lastCopied(writeText)).toEqual({
			name: 'alpha',
			api: CAMERA,
			model: 'v:c:a',
			attributes: { nested: { deep: 1 } },
		})
	})

	it('copies every config, sorted by name, as one array from Copy JSON', async () => {
		stageDiscovery(alphaAndZeta())
		const writeText = stubClipboard()
		renderSubject()
		await pressDiscover()

		await userEvent.click(screen.getByRole('button', { name: 'Copy JSON' }))

		expect(lastCopied(writeText)).toEqual([
			{ name: 'alpha', api: CAMERA, model: 'v:c:a', attributes: { nested: { deep: 1 } } },
			{ name: 'zeta', api: CAMERA, model: 'v:c:z', attributes: { width_px: 640 } },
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
				CAMERA,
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
