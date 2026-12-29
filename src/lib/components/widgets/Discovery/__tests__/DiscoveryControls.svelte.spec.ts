import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { DiscoveryClient, type JsonValue, MachineConnectionEvent } from '@viamrobotics/sdk'
import {
	queryRequest,
	queryRequests,
	stageConnectionStatus,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { RefetchIntervals } from '#lib/components/refetch-interval-store.svelte.js'
import { tick } from 'svelte'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { fakeServices, makeConfig, onvifStreams, webcamModes } from './fixtures/discoveries-config'
import Pane from './fixtures/DiscoveryControlsPane.svelte'
import { stageDiscovery } from './fixtures/stage-discovery.ts'
import { lastCopied, stubClipboard } from './fixtures/stub-clipboard.ts'

const cameraApi = 'rdk:component:camera'

function singleVariant() {
	stageDiscovery([
		makeConfig('USB20HDUVCWebCam', cameraApi, 'rdk:builtin:webcam', {
			format: 'MJPEG',
			width_px: 1280,
		}),
	])
}

function withAbsentMode() {
	stageDiscovery([
		makeConfig('cam-0', cameraApi, 'viam:camera:webcam', { mode: 'low' }),
		makeConfig('cam-1', cameraApi, 'viam:camera:webcam', {}),
	])
}

function stageInFlight() {
	stageQuery(DiscoveryClient, 'discoverResources', {})
}

function stagePreview(data: NonNullable<JsonValue>) {
	stageQuery(DiscoveryClient, 'doCommand', { data })
}

function block(name: string) {
	return screen.getByRole('group', { name })
}

function blockNames() {
	return screen
		.getAllByRole('group')
		.filter((group) => !Object.hasOwn(group.dataset, 'toggleGroupRoot'))
		.map((group) => group.getAttribute('aria-labelledby'))
		.filter((id) => id !== null)
		.map((id) => document.querySelector(`#${CSS.escape(id)}`)?.textContent.trim())
		.filter((name) => name !== undefined && name !== '')
}

function readoutText(scope: HTMLElement, label: string) {
	return within(scope)
		.getByRole('group', { name: label })
		.querySelector('.readout-value')
		?.textContent.trim()
}

async function pickToggle(scope: HTMLElement, field: string, option: string) {
	const group = within(scope).getByRole('radiogroup', { name: field })
	await userEvent.click(within(group).getByRole('radio', { name: option }))
}

async function settleLayout() {
	await document.fonts.ready
}

function copyIndicator() {
	return screen.getByRole('button', { name: 'Resource preview: 1 error, show details' })
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('DiscoveryControls', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('shows one block per resource, grouping indexed configs', () => {
		stageDiscovery([...webcamModes, ...fakeServices, ...onvifStreams])

		render(Pane)

		expect(screen.getByRole('heading', { level: 3, name: 'Resource preview' })).toBeInTheDocument()
		expect(blockNames()).toEqual(['amcrest', 'fake1', 'fake2', 'IntegratedCamera'])
		expect(within(block('IntegratedCamera')).getByText('6 variants')).toBeInTheDocument()
	})

	it('names each block with a heading inside it', () => {
		stageDiscovery(fakeServices)

		render(Pane)

		expect(block('fake1')).toContainElement(
			screen.getByRole('heading', { level: 4, name: 'fake1' })
		)
	})

	it('keeps a pick in one block when another model yields a resource of the same name', async () => {
		stageDiscovery([
			makeConfig('cam-0', 'rdk:component:camera', 'viam:camera:a', { mode: 'low' }),
			makeConfig('cam-1', 'rdk:component:camera', 'viam:camera:a', { mode: 'high' }),
			makeConfig('cam-0', 'rdk:component:camera', 'viam:camera:b', { mode: 'low' }),
			makeConfig('cam-1', 'rdk:component:camera', 'viam:camera:b', { mode: 'high' }),
		])

		render(Pane)
		const [first, second] = screen.getAllByRole('group', { name: 'cam' })
		if (first === undefined || second === undefined) throw new Error('expected two cam blocks')

		await userEvent.click(within(first).getByRole('radio', { name: 'high' }))

		expect(readoutText(first, 'name')).toBe('cam-1')
		expect(readoutText(second, 'name')).toBe('cam-0')
	})

	it('draws a toggle for each field that varies, with the current value checked', () => {
		stageDiscovery(webcamModes)

		render(Pane)

		const camera = block('IntegratedCamera')
		expect(within(camera).queryAllByRole('combobox')).toHaveLength(0)
		function checked(field: string, option: string) {
			return within(within(camera).getByRole('radiogroup', { name: field })).getByRole('radio', {
				name: option,
			})
		}

		expect(checked('frame_rate', '30')).toBeChecked()
		expect(checked('height_px', '480')).toBeChecked()
		expect(checked('width_px', '640')).toBeChecked()
	})

	it('draws a readout for each field every variant shares', () => {
		stageDiscovery(webcamModes)

		render(Pane)

		const camera = block('IntegratedCamera')
		expect(readoutText(camera, 'name')).toBe('IntegratedCamera-0')
		expect(readoutText(camera, 'video_path')).toBe('video0')
	})

	it('lists every value of a toggle field as an option', () => {
		stageDiscovery(webcamModes)
		render(Pane)

		const group = within(block('IntegratedCamera')).getByRole('radiogroup', { name: 'width_px' })

		expect(
			within(group)
				.getAllByRole('radio')
				.map((radio) => radio.textContent.trim())
		).toEqual(['640', '1280'])
	})

	it.each([
		{
			case: 'four values',
			values: ['10', '20', '30', '40'],
			drawn: 'combobox',
			notDrawn: 'radiogroup',
		},
		{
			case: 'two values that total more than 12 characters',
			values: ['/dev/video-short', '/dev/video-longer-than-sixteen'],
			drawn: 'combobox',
			notDrawn: 'radiogroup',
		},
		{
			case: 'three values that each fit and total 15 characters',
			values: ['aaaaa', 'bbbbb', 'ccccc'],
			drawn: 'combobox',
			notDrawn: 'radiogroup',
		},
		{
			case: 'three values that total 12 characters',
			values: ['auto', 'high', 'low'],
			drawn: 'radiogroup',
			notDrawn: 'combobox',
		},
	])('draws a $drawn for a field with $case', (row) => {
		stageDiscovery(
			row.values.map((value, index) =>
				makeConfig(`cam-${index}`, cameraApi, 'viam:camera:webcam', { mode: value })
			)
		)

		render(Pane)

		const camera = block('cam')
		expect(within(camera).getByRole(row.drawn, { name: 'mode' })).toBeInTheDocument()
		expect(within(camera).queryByRole(row.notDrawn, { name: 'mode' })).not.toBeInTheDocument()
	})

	it('lists every value of a select field as an option', async () => {
		stageDiscovery(
			[10, 20, 30, 40].map((rate, index) =>
				makeConfig(`cam-${index}`, cameraApi, 'viam:camera:webcam', { frame_rate: rate })
			)
		)

		render(Pane)

		await userEvent.click(within(block('cam')).getByRole('combobox', { name: 'frame_rate' }))

		const options = await screen.findAllByRole('option')
		expect(options.map((option) => option.textContent.trim())).toEqual(['10', '20', '30', '40'])
	})

	it('keeps a three-value toggle inside its column in the 320 px pane', async () => {
		stageDiscovery(
			['auto', 'high', 'low'].map((mode, index) =>
				makeConfig(`cam-${index}`, cameraApi, 'viam:camera:webcam', { mode })
			)
		)

		render(Pane)

		const group = await screen.findByRole('radiogroup', { name: 'mode' })
		await settleLayout()

		const column = group.parentElement
		expect(group.getBoundingClientRect().right, 'toggle right edge').toBeLessThanOrEqual(
			column?.getBoundingClientRect().right ?? 0
		)
	})

	it('lands a pick on the variant that keeps the most other values', async () => {
		stageDiscovery(webcamModes)
		render(Pane)

		await pickToggle(block('IntegratedCamera'), 'frame_rate', '60')

		expect(readoutText(block('IntegratedCamera'), 'name')).toBe('IntegratedCamera-4')
	})

	it('adds the picked variant own config, name included', async () => {
		stageDiscovery(webcamModes)
		const onaddcomponent = vi.fn()
		render(Pane, { props: { onaddcomponent } })
		await pickToggle(block('IntegratedCamera'), 'frame_rate', '60')

		await userEvent.click(
			within(block('IntegratedCamera')).getByRole('button', { name: 'Add to config' })
		)

		expect(onaddcomponent.mock.lastCall?.[0].toJson()).toEqual({
			name: 'IntegratedCamera-4',
			api: cameraApi,
			model: 'viam:camera:webcam',
			attributes: { video_path: 'video0', width_px: 640, height_px: 480, frame_rate: 60 },
		})
	})

	it('copies the picked variant as the resource', async () => {
		stageDiscovery(webcamModes)
		const writeText = stubClipboard()
		render(Pane)
		await pickToggle(block('IntegratedCamera'), 'width_px', '1280')

		await userEvent.click(
			within(block('IntegratedCamera')).getByRole('button', { name: 'Copy resource' })
		)

		expect(lastCopied(writeText)).toEqual({
			name: 'IntegratedCamera-1',
			api: cameraApi,
			model: 'viam:camera:webcam',
			attributes: { video_path: 'video0', width_px: 1280, height_px: 720, frame_rate: 30 },
		})
	})

	it('copies the picked variant attributes', async () => {
		stageDiscovery(webcamModes)
		const writeText = stubClipboard()
		render(Pane)
		await pickToggle(block('IntegratedCamera'), 'width_px', '1280')

		await userEvent.click(
			within(block('IntegratedCamera')).getByRole('button', { name: 'Copy attributes' })
		)

		expect(lastCopied(writeText)).toEqual({
			video_path: 'video0',
			width_px: 1280,
			height_px: 720,
			frame_rate: 30,
		})
	})

	it('resets the pick when a new result no longer holds the picked variant', async () => {
		stageDiscovery(webcamModes)
		render(Pane)
		await pickToggle(block('IntegratedCamera'), 'frame_rate', '60')

		stageDiscovery(webcamModes.slice(0, 3))
		await tick()

		expect(readoutText(block('IntegratedCamera'), 'name')).toBe('IntegratedCamera-0')
	})

	it.each([
		{ change: 'partID', props: { partID: 'other-part' } },
		{ change: 'resourceName', props: { resourceName: 'other-discovery' } },
	])('clears the picks when the $change changes', async (row) => {
		stageDiscovery(webcamModes)
		const { rerender } = render(Pane)
		await pickToggle(block('IntegratedCamera'), 'frame_rate', '60')
		expect(readoutText(block('IntegratedCamera'), 'name')).toBe('IntegratedCamera-4')

		await rerender(row.props)

		expect(readoutText(block('IntegratedCamera'), 'name')).toBe('IntegratedCamera-0')
	})

	describe('given a single variant', () => {
		it('draws no toggle and no select', () => {
			singleVariant()

			render(Pane)

			const camera = block('USB20HDUVCWebCam')
			expect(within(camera).queryAllByRole('radiogroup')).toHaveLength(0)
			expect(within(camera).queryAllByRole('combobox')).toHaveLength(0)
		})

		it('shows no variants badge', () => {
			singleVariant()

			render(Pane)

			expect(within(block('USB20HDUVCWebCam')).queryByText(/variants/u)).not.toBeInTheDocument()
		})

		it('shows every field as a readout', () => {
			singleVariant()

			render(Pane)

			const camera = block('USB20HDUVCWebCam')
			expect(readoutText(camera, 'format')).toBe('MJPEG')
			expect(readoutText(camera, 'width_px')).toBe('1280')
		})
	})

	it('offers only the copies without a handler', () => {
		stageDiscovery(fakeServices.slice(0, 1))

		render(Pane)

		expect(
			within(block('fake1'))
				.getAllByRole('button')
				.map((button) => button.textContent.trim())
		).toEqual(['Copy resource', 'Copy attributes'])
	})

	it('reads No resources discovered when none are found', () => {
		stageDiscovery([])

		render(Pane)

		expect(screen.getByText('No resources discovered')).toBeInTheDocument()
	})

	it('keeps the refresh row when none are found', () => {
		stageDiscovery([])

		render(Pane)

		expect(screen.getByRole('button', { name: 'Refresh' })).toBeInTheDocument()
	})

	it('shows a bar on the first run', () => {
		stageInFlight()

		render(Pane)

		expect(screen.getByRole('progressbar', { name: 'Loading' })).toBeInTheDocument()
	})

	it('sets no aria-busy on the bar', () => {
		stageInFlight()

		render(Pane)

		expect(screen.getByRole('progressbar', { name: 'Loading' })).not.toHaveAttribute('aria-busy')
	})

	it('draws no blocks on the first run', () => {
		stageInFlight()

		render(Pane)

		expect(screen.queryAllByRole('heading', { level: 4 })).toHaveLength(0)
	})

	it('keeps the blocks under the bar on a later run', () => {
		stageQuery(DiscoveryClient, 'discoverResources', { data: fakeServices, refetching: true })

		render(Pane)

		expect(screen.getByRole('progressbar', { name: 'Loading' })).toBeInTheDocument()
		expect(blockNames()).toEqual(['fake1', 'fake2'])
	})

	it('keeps the refresh row and the first block in place when a later run ends', async () => {
		stageQuery(DiscoveryClient, 'discoverResources', { data: fakeServices, refetching: true })
		render(Pane)
		await settleLayout()
		function tops() {
			return [
				screen.getByRole('button', { name: 'Resume' }).getBoundingClientRect().top,
				block('fake1').getBoundingClientRect().top,
			]
		}

		await expect.poll(() => screen.queryByRole('progressbar')).toBeInTheDocument()
		const during = tops()

		stageDiscovery(fakeServices)
		await tick()

		expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
		expect(tops()).toEqual(during)
	})

	it('copies the chosen variant of every result as one array, following a pick', async () => {
		stageDiscovery([...webcamModes, ...fakeServices])
		const writeText = stubClipboard()
		render(Pane)
		await pickToggle(block('IntegratedCamera'), 'width_px', '1280')

		await userEvent.click(screen.getByRole('button', { name: 'Copy all configs' }))

		expect(lastCopied(writeText)).toEqual([
			{ name: 'fake1', api: 'rdk:component:motor', model: 'viam:motor:fake', attributes: {} },
			{ name: 'fake2', api: 'rdk:component:sensor', model: 'viam:motor:fake', attributes: {} },
			{
				name: 'IntegratedCamera-1',
				api: cameraApi,
				model: 'viam:camera:webcam',
				attributes: { video_path: 'video0', width_px: 1280, height_px: 720, frame_rate: 30 },
			},
		])
	})

	it('offers no Copy all configs without results', () => {
		stageDiscovery([])

		render(Pane)

		expect(screen.queryByRole('button', { name: 'Copy all configs' })).not.toBeInTheDocument()
	})

	it('sends a failed discovery to the indicator', () => {
		stageQuery(DiscoveryClient, 'discoverResources', {
			data: [],
			error: new Error('discovery failed'),
		})

		render(Pane)

		expect(copyIndicator()).toBeInTheDocument()
	})

	it('sends a failed preview to the indicator', () => {
		stageDiscovery(fakeServices.slice(0, 1))
		stageQuery(DiscoveryClient, 'doCommand', { error: new Error('preview failed') })

		render(Pane, { props: { withPreview: true } })

		expect(copyIndicator()).toBeInTheDocument()
	})

	it('sends a failed copy to the indicator', async () => {
		stageDiscovery(fakeServices.slice(0, 1))
		vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'))
		render(Pane)

		await userEvent.click(within(block('fake1')).getByRole('button', { name: 'Copy resource' }))

		expect(
			await screen.findByRole('button', { name: 'Resource preview: 1 error, show details' })
		).toBeInTheDocument()
	})

	it('clears an earlier copy error when a copy succeeds', async () => {
		stageDiscovery(fakeServices.slice(0, 1))
		vi.spyOn(navigator.clipboard, 'writeText')
			.mockRejectedValueOnce(new Error('denied'))
			.mockResolvedValue()

		render(Pane)
		await userEvent.click(within(block('fake1')).getByRole('button', { name: 'Copy resource' }))
		await screen.findByRole('button', { name: 'Resource preview: 1 error, show details' })

		await userEvent.click(within(block('fake1')).getByRole('button', { name: 'Copy resource' }))

		await expect
			.poll(() => screen.queryByRole('button', { name: 'Resource preview: 1 error, show details' }))
			.not.toBeInTheDocument()
	})

	it('renders nothing of the widget on a disconnected machine', () => {
		stageDiscovery(fakeServices)
		stageConnectionStatus(MachineConnectionEvent.DISCONNECTED)

		render(Pane)

		expect(screen.queryByRole('heading', { name: 'Resource preview' })).not.toBeInTheDocument()
		expect(screen.queryByRole('group', { name: 'fake1' })).not.toBeInTheDocument()
	})

	describe('polling', () => {
		it('starts paused with the query not polling', () => {
			render(Pane)

			expect(queryRequest('discoverResources').options).toMatchObject({ refetchInterval: false })
		})

		it('refetches the discovery from Refresh', async () => {
			render(Pane)
			const before = queryRequest('discoverResources').fetches

			await userEvent.click(screen.getByRole('button', { name: 'Refresh' }))

			expect(queryRequest('discoverResources').fetches).toBe(before + 1)
		})

		it('polls at the resume rate after Resume', async () => {
			render(Pane)

			await userEvent.click(screen.getByRole('button', { name: 'Resume' }))

			expect(queryRequest('discoverResources').options).toMatchObject({
				refetchInterval: RefetchIntervals.ONE_SEC,
			})
		})

		it('polls at the rate picked in the rate picker', async () => {
			render(Pane)
			await userEvent.click(screen.getByRole('button', { name: 'Resume' }))

			await userEvent.click(screen.getByRole('combobox', { name: 'Updates' }))
			await userEvent.click(await screen.findByRole('option', { name: 'every 5 seconds' }))

			expect(queryRequest('discoverResources').options).toMatchObject({
				refetchInterval: RefetchIntervals.FIVE_SEC,
			})
		})
	})

	it('draws an attribute called name as attributes.name beside the variant name', () => {
		stageDiscovery(
			['low', 'high'].map((mode, index) =>
				makeConfig(`cam-${index}`, cameraApi, 'viam:camera:webcam', {
					name: `a${index}`,
					mode,
				})
			)
		)

		render(Pane)

		const camera = block('cam')
		expect(readoutText(camera, 'name')).toBe('cam-0')
		expect(within(camera).getByRole('radiogroup', { name: 'attributes.name' })).toBeInTheDocument()
		expect(within(camera).getAllByText('name')).toHaveLength(1)
	})

	it('picks the variant through the attributes.name toggle', async () => {
		stageDiscovery(
			['low', 'high'].map((mode, index) =>
				makeConfig(`cam-${index}`, cameraApi, 'viam:camera:webcam', {
					name: `a${index}`,
					mode,
				})
			)
		)

		render(Pane)

		await pickToggle(block('cam'), 'attributes.name', 'a1')

		expect(readoutText(block('cam'), 'name')).toBe('cam-1')
	})

	it('draws a fixed attribute called name as an attributes.name readout', () => {
		stageDiscovery(
			['low', 'high'].map((mode, index) =>
				makeConfig(`cam-${index}`, cameraApi, 'viam:camera:webcam', { name: 'shared', mode })
			)
		)

		render(Pane)

		const camera = block('cam')
		expect(readoutText(camera, 'name')).toBe('cam-0')
		expect(readoutText(camera, 'attributes.name')).toBe('shared')
	})

	describe('given a field some variants lack', () => {
		it('offers a Not set option after the values', () => {
			withAbsentMode()
			render(Pane)

			const group = within(block('cam')).getByRole('radiogroup', { name: 'mode' })

			expect(
				within(group)
					.getAllByRole('radio')
					.map((radio) => radio.textContent.trim())
			).toEqual(['low', 'Not set'])
		})

		it('lands on the variant without the field when Not set is picked', async () => {
			withAbsentMode()
			render(Pane)

			await pickToggle(block('cam'), 'mode', 'Not set')

			expect(readoutText(block('cam'), 'name')).toBe('cam-1')
			expect(
				within(within(block('cam')).getByRole('radiogroup', { name: 'mode' })).getByRole('radio', {
					name: 'Not set',
				})
			).toBeChecked()
		})

		it('lands back on the variant with the field when a value is picked after Not set', async () => {
			withAbsentMode()
			render(Pane)
			await pickToggle(block('cam'), 'mode', 'Not set')

			await pickToggle(block('cam'), 'mode', 'low')

			expect(readoutText(block('cam'), 'name')).toBe('cam-0')
		})
	})

	it('adds the variant without the field when Not set is picked', async () => {
		stageDiscovery([
			makeConfig('cam-0', cameraApi, 'viam:camera:webcam', { mode: 'low', width_px: 640 }),
			makeConfig('cam-1', cameraApi, 'viam:camera:webcam', { width_px: 640 }),
		])

		const onaddcomponent = vi.fn()
		render(Pane, { props: { onaddcomponent } })
		await pickToggle(block('cam'), 'mode', 'Not set')

		await userEvent.click(within(block('cam')).getByRole('button', { name: 'Add to config' }))

		expect(onaddcomponent.mock.lastCall?.[0].toJson()).toEqual({
			name: 'cam-1',
			api: cameraApi,
			model: 'viam:camera:webcam',
			attributes: { width_px: 640 },
		})
	})

	it('renders the host preview for the selected variant with the preview text', () => {
		stageDiscovery(webcamModes)
		stagePreview({ preview: 'preview-a' })

		render(Pane, { props: { withPreview: true } })

		expect(
			within(block('IntegratedCamera')).getByText('IntegratedCamera-0: preview-a')
		).toBeInTheDocument()
	})

	it('passes no preview text when the result holds no preview string', () => {
		stageDiscovery(fakeServices.slice(0, 1))
		stagePreview({ preview: 42 })

		render(Pane, { props: { withPreview: true } })

		expect(within(block('fake1')).getByText('fake1: none')).toBeInTheDocument()
	})

	it('shows a bar while the preview loads', () => {
		stageDiscovery(fakeServices.slice(0, 1))
		stageQuery(DiscoveryClient, 'doCommand', {})

		render(Pane, { props: { withPreview: true } })

		expect(
			within(block('fake1')).getByRole('progressbar', { name: 'Loading preview' })
		).toBeInTheDocument()

		expect(within(block('fake1')).getByText('fake1: loading')).toBeInTheDocument()
	})

	it('keeps the preview in place when its bar goes', async () => {
		stageDiscovery(fakeServices.slice(0, 1))
		stageQuery(DiscoveryClient, 'doCommand', {})
		render(Pane, { props: { withPreview: true } })
		await settleLayout()
		const during = screen.getByText('fake1: loading').getBoundingClientRect().top

		stagePreview({ preview: 'preview-a' })
		await tick()

		expect(screen.queryByRole('progressbar', { name: 'Loading preview' })).not.toBeInTheDocument()
		expect(screen.getByText('fake1: preview-a').getBoundingClientRect().top).toBe(during)
	})

	it('reloads the preview through the preview DoCommand when the pick changes', async () => {
		stageDiscovery(webcamModes)
		stageQuery(DiscoveryClient, 'doCommand', { settled: true })
		render(Pane, { props: { withPreview: true } })

		await pickToggle(block('IntegratedCamera'), 'frame_rate', '60')

		expect(queryRequest('doCommand').args).toEqual([
			{
				command: 'preview',
				attributes: { video_path: 'video0', width_px: 640, height_px: 480, frame_rate: 60 },
			},
		])

		expect(
			within(block('IntegratedCamera')).getByText('IntegratedCamera-4: none')
		).toBeInTheDocument()
	})

	it('loads no preview without a componentPreview snippet', () => {
		stageDiscovery(webcamModes)

		render(Pane)

		expect(queryRequests().filter((request) => request.method === 'doCommand')).toHaveLength(0)
	})

	it('puts two blocks side by side from @2xl', async () => {
		stageDiscovery([...onvifStreams, ...webcamModes])

		render(Pane, { props: { isWide: true } })

		const amcrest = await screen.findByRole('group', { name: 'amcrest' })
		await settleLayout()

		expect(amcrest.getBoundingClientRect().top).toBe(
			block('IntegratedCamera').getBoundingClientRect().top
		)
	})

	it('keeps the root and the pane within 320 px with long names and values', async () => {
		stageDiscovery([
			makeConfig(
				'HIKVISION-DS2CD2043G2I-G12345678-with-a-very-long-discovered-name',
				cameraApi,
				'viam:viamrtsp:rtsp',
				{ rtsp_address: 'rtsp://192.168.1.64:554/Streaming/Channels/101/with/a/long/path' }
			),
			...webcamModes,
		])

		const { container } = render(Pane, { props: { onaddcomponent: vi.fn() } })
		await screen.findByRole('group', { name: 'IntegratedCamera' })
		await settleLayout()

		const pane = screen.getByTestId('pane')
		const root = pane.firstElementChild ?? container
		expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth).toBeLessThanOrEqual(pane.clientWidth)
	})
})
