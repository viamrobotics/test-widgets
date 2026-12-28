import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { follows } from '#lib/components/__tests__/fixtures/dom-order.js'
import {
	frameOptionsButton,
	frameOptionsPanel,
	openFrameOptions,
} from '#lib/components/__tests__/fixtures/frame-options.js'
import { statusLine } from '#lib/components/__tests__/fixtures/locators.js'
import { type ComponentProps, createRawSnippet, tick } from 'svelte'
import { describe, expect, it, vi } from 'vitest'

import type { StubImagePayload } from './fixtures/stub-image-payload'

import { MediaFrame } from '../index'
import MediaFrameFit from '../MediaFrameFit.svelte'
import { fixedFit } from './fixtures/fixed-fit'
import Host from './fixtures/MediaFrameHost.svelte'
import { recordingReporter } from './fixtures/recording-reporter'

const noop = createRawSnippet(() => ({ render: () => '<i></i>' }))

const streamRows = [
	{ source: 'a host stream', stream: () => document.createElement('canvas').captureStream() },
	{ source: 'no host stream', stream: undefined },
]

const pngCapture = { binaryData: new Uint8Array([1, 2, 3]), mimeType: 'image/png' }

const FRAME_LABEL = 'GetImages'

type Scope = ReturnType<typeof within>

function addToDataset() {
	return {
		captureFrame: vi.fn(async () => pngCapture),
		onconfirm: vi.fn(async () => {}),
		partID: 'part-1',
		resourceName: 'camera-1',
		methodName: 'getImages',
	}
}

function queryFrame() {
	return screen.getByRole('group', { name: FRAME_LABEL })
}

async function renderOpen(options: { props?: ComponentProps<typeof Host> } = {}) {
	const rendered = render(Host, options)
	const panel = await openFrameOptions(FRAME_LABEL)
	return { ...rendered, panel }
}

function mediaBox() {
	const box = screen.getByTestId('media').parentElement
	if (!box) throw new Error('The media has no box around it')
	return box
}

function allControls() {
	return {
		fps: 30,
		startAutomatically: true,
		pictureInPicture: { key: 'camera-1' },
		addToDataset: addToDataset(),
		cursorPosition: false,
		fit: fixedFit('keep-ratio'),
		withOverlay: true,
		withChildren: true,
		withSource: true,
		captureFrame: async () => pngCapture,
	}
}

function stubDownloadClick() {
	const downloads: string[] = []
	vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
		this: HTMLAnchorElement
	) {
		downloads.push(this.download)
	})

	return downloads
}

vi.mock('@viamrobotics/svelte-sdk', async () => ({
	...(await import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')),
	createStreamClient: () => ({ mediaStream: undefined }),
}))

function splashProps() {
	return {
		running: false,
		onstart: vi.fn(),
		startLabel: 'Start point cloud',
		fps: 12,
		pictureInPicture: { key: 'camera-1' },
		addToDataset: addToDataset(),
		withOverlay: true,
		captureFrame: async () => pngCapture,
	}
}

function stubPictureInPicture(open: () => Promise<PictureInPictureWindow>) {
	vi.spyOn(HTMLMediaElement.prototype, 'readyState', 'get').mockReturnValue(
		HTMLMediaElement.HAVE_ENOUGH_DATA
	)

	vi.spyOn(HTMLVideoElement.prototype, 'requestPictureInPicture').mockImplementation(open)
}

function openingWindow() {
	return Promise.resolve(Object.assign(new EventTarget(), { width: 1, height: 1, onresize: null }))
}

describe('MediaFrame', () => {
	it('renders the media and an empty status line when no part is rendered', () => {
		render(Host)

		expect(within(queryFrame()).getByTestId('media')).toBeVisible()
		expect(statusLine().textContent?.trim()).toBe('')
	})

	it.each([
		{ aspectRatio: undefined, ratio: 16 / 9 },
		{ aspectRatio: '1 / 1', ratio: 1 },
	])(
		'sizes the media at $ratio when the aspect ratio is $aspectRatio',
		async ({ aspectRatio, ratio }) => {
			render(Host, { props: { aspectRatio } })
			await document.fonts.ready

			const { width, height } = screen.getByTestId('media').getBoundingClientRect()

			expect(width / height).toBeCloseTo(ratio, 1)
		}
	)

	it('draws the fps rounded to one decimal', () => {
		render(Host, { props: { fps: 29.97 } })

		expect(within(queryFrame()).getByText('30.0fps')).toBeVisible()
	})

	it.each([
		{
			part: 'StartAutomatically',
			props: () => ({ startAutomatically: false }),
			find: (panel: Scope) => panel.getByRole('checkbox', { name: 'Start feed automatically' }),
		},
		{
			part: 'CursorPosition',
			props: () => ({ cursorPosition: false }),
			find: (panel: Scope) => panel.getByRole('checkbox', { name: 'Mouse position tooltip' }),
		},
		{
			part: 'Screenshot',
			props: () => ({ captureFrame: async () => pngCapture }),
			find: (panel: Scope) =>
				within(panel.getByRole('group', { name: 'Actions' })).getByRole('button', {
					name: 'Screenshot',
				}),
		},
		{
			part: 'PictureInPicture',
			props: () => ({ pictureInPicture: { key: 'camera-1' } }),
			find: (panel: Scope) =>
				within(panel.getByRole('group', { name: 'Actions' })).getByRole('button', {
					name: 'Picture-in-picture',
				}),
		},
		{
			part: 'AddToDataset',
			props: () => ({ addToDataset: addToDataset() }),
			find: (panel: Scope) =>
				within(panel.getByRole('group', { name: 'Actions' })).getByRole('button', {
					name: 'Add to dataset',
				}),
		},
		{
			part: 'Fit',
			props: () => ({ fit: fixedFit('keep-ratio') }),
			find: (panel: Scope) => panel.getByRole('combobox', { name: 'Fit' }),
		},
		{
			part: 'source',
			props: () => ({ withSource: true }),
			find: (panel: Scope) => panel.getByTestId('host-source'),
		},
		{
			part: 'children',
			props: () => ({ withChildren: true }),
			find: (panel: Scope) => panel.getByTestId('host-controls'),
		},
	])('renders $part in the options panel when the host chooses it', async ({ props, find }) => {
		const { panel } = await renderOpen({ props: props() })

		expect(find(within(panel))).toBeVisible()
	})

	it('renders the overlay inside the frame when the host chooses it', () => {
		render(Host, { props: { withOverlay: true } })

		expect(within(queryFrame()).getByTestId('overlay')).toBeVisible()
	})

	it('draws the source first in the panel, then Fit, then the host children', async () => {
		await renderOpen({
			props: { withSource: true, withChildren: true, fit: fixedFit('keep-ratio') },
		})

		const source = screen.getByTestId('host-source')
		const fit = screen.getByRole('combobox', { name: 'Fit' })
		const children = screen.getByTestId('host-controls')

		expect(follows(source, fit)).toBe(true)
		expect(follows(fit, children)).toBe(true)
	})

	it('stacks Fit under the actions', async () => {
		await renderOpen({
			props: { fit: fixedFit('keep-ratio'), captureFrame: async () => pngCapture },
		})

		await document.fonts.ready

		const actions = screen.getByRole('group', { name: 'Actions' }).getBoundingClientRect()
		const fit = screen.getByRole('combobox', { name: 'Fit' }).getBoundingClientRect()

		expect(fit.top).toBeGreaterThanOrEqual(actions.bottom)
	})

	it('stacks the checkboxes one under the other', async () => {
		await renderOpen({ props: { startAutomatically: false, cursorPosition: false } })
		await document.fonts.ready

		const start = screen
			.getByRole('checkbox', { name: 'Start feed automatically' })
			.getBoundingClientRect()

		const cursor = screen
			.getByRole('checkbox', { name: 'Mouse position tooltip' })
			.getBoundingClientRect()

		expect(cursor.top).toBeGreaterThanOrEqual(start.bottom)
	})

	it('draws the overlay inside the media', async () => {
		render(Host, { props: { withOverlay: true } })
		await document.fonts.ready

		const media = screen.getByTestId('media').getBoundingClientRect()
		const overlay = screen.getByTestId('overlay').getBoundingClientRect()

		expect(overlay.top).toBeGreaterThanOrEqual(media.top)
		expect(overlay.left).toBeGreaterThanOrEqual(media.left)
		expect(overlay.bottom).toBeLessThanOrEqual(media.bottom)
		expect(overlay.right).toBeLessThanOrEqual(media.right)
	})

	it('writes Start feed automatically back to its binding', async () => {
		const user = userEvent.setup()
		await renderOpen({ props: { startAutomatically: false } })

		await user.click(screen.getByRole('checkbox', { name: 'Start feed automatically' }))

		expect(screen.getByTestId('start-automatically')).toHaveTextContent('true')
	})

	it('writes Mouse position tooltip back to its binding', async () => {
		const user = userEvent.setup()
		await renderOpen({ props: { cursorPosition: true } })

		await user.click(screen.getByRole('checkbox', { name: 'Mouse position tooltip' }))

		expect(screen.getByTestId('cursor-position')).toHaveTextContent('false')
	})

	it('hides Picture-in-picture in Firefox', async () => {
		vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
			'Mozilla/5.0 (Macintosh; rv:132.0) Gecko/20100101 Firefox/132.0'
		)

		await renderOpen({ props: { pictureInPicture: { key: 'camera-1' } } })
		await tick()

		expect(screen.queryByRole('button', { name: 'Picture-in-picture' })).not.toBeInTheDocument()
	})

	it('shows Picture-in-picture in another browser', async () => {
		await renderOpen({ props: { pictureInPicture: { key: 'camera-1' } } })
		await tick()

		expect(screen.getByRole('button', { name: 'Picture-in-picture' })).toBeVisible()
	})

	it.each([
		{
			part: 'Screenshot',
			draw: () =>
				render(MediaFrame.Screenshot, { props: { captureFrame: async () => pngCapture } }),
		},
		{
			part: 'PictureInPicture',
			draw: () =>
				render(MediaFrame.PictureInPicture, { props: { pictureInPicture: { key: 'camera-1' } } }),
		},
		{
			part: 'AddToDataset',
			draw: () => render(MediaFrame.AddToDataset, { props: { addToDataset: addToDataset() } }),
		},
		{ part: 'Actions', draw: () => render(MediaFrame.Actions, { props: { children: noop } }) },
		{ part: 'Options', draw: () => render(MediaFrame.Options, { props: { children: noop } }) },
		{
			part: 'Fit',
			draw: () => render(MediaFrameFit, { props: { fit: fixedFit('keep-ratio') } }),
		},
		{
			part: 'StartAutomatically',
			draw: () => render(MediaFrame.StartAutomatically, { props: { checked: false } }),
		},
		{
			part: 'CursorPosition',
			draw: () => render(MediaFrame.CursorPosition, { props: { checked: false } }),
		},
	])('throws a clear error when $part is rendered outside a root', ({ part, draw }) => {
		expect(draw).toThrow(`MediaFrame.${part} must be rendered inside a MediaFrame.Root.`)
	})
})

describe('MediaFrame splash', () => {
	it.each(['Screenshot', 'Picture-in-picture', 'Add to dataset'])(
		'holds %s back until the media runs',
		async (name) => {
			await renderOpen({ props: splashProps() })
			await tick()

			expect(screen.getByRole('button', { name })).toHaveAttribute('aria-disabled', 'true')
		}
	)

	it('hides the overlay and the fps until the media runs', () => {
		render(Host, { props: splashProps() })

		expect(screen.queryByTestId('overlay')).not.toBeInTheDocument()
		expect(screen.queryByText('12.0fps')).not.toBeInTheDocument()
	})

	it('calls onstart when the start button is pressed', async () => {
		const user = userEvent.setup()
		const props = splashProps()
		render(Host, { props })

		await user.click(screen.getByRole('button', { name: 'Start point cloud' }))

		expect(props.onstart).toHaveBeenCalledOnce()
	})

	it('reads Start feed by default', () => {
		render(Host, { props: { running: false, onstart: vi.fn() } })

		expect(screen.getByRole('button', { name: 'Start feed' })).toBeVisible()
	})

	it('shows no splash without onstart', () => {
		render(Host, { props: { running: false } })

		expect(screen.queryByRole('button', { name: 'Start feed' })).not.toBeInTheDocument()
	})

	it('shows no splash once running', () => {
		render(Host, { props: { running: true, onstart: vi.fn() } })

		expect(screen.queryByRole('button', { name: 'Start feed' })).not.toBeInTheDocument()
	})
})

describe('MediaFrame actions', () => {
	it('saves the screenshot under the label, the time, and the extension', async () => {
		const user = userEvent.setup()
		const downloads = stubDownloadClick()
		await renderOpen({
			props: {
				label: 'GetImages',
				captureFrame: async () => ({ binaryData: new Uint8Array([1]), mimeType: 'image/jpeg' }),
			},
		})

		await user.click(screen.getByRole('button', { name: 'Screenshot' }))
		await tick()

		expect(downloads).toHaveLength(1)
		expect(downloads[0]).toMatch(/^GetImages-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}\.\d{3}Z\.jpg$/)
	})

	it.each(['Screenshot', 'Picture-in-picture', 'Add to dataset'])(
		'keeps %s focusable on the splash and says to start first',
		async (name) => {
			await renderOpen({
				props: {
					running: false,
					startLabel: 'Start point cloud',
					pictureInPicture: { key: 'camera-1' },
					addToDataset: addToDataset(),
					onstart: () => {},
					captureFrame: async () => pngCapture,
				},
			})

			await tick()
			const button = screen.getByRole('button', { name })

			button.focus()
			await tick()

			expect(button).toHaveFocus()
			expect(button).not.toHaveAttribute('disabled')
			expect(button).toHaveAccessibleDescription('Press Start point cloud first.')
		}
	)

	it('holds back every action with the reason its caller gives, until there is something to capture', async () => {
		const user = userEvent.setup()
		const captureFrame = vi.fn(async () => pngCapture)
		const { rerender } = await renderOpen({
			props: {
				emptyReason: 'Fetch a point cloud first.',
				pictureInPicture: { key: 'camera-1' },
				addToDataset: addToDataset(),
				captureFrame,
			},
		})

		await tick()
		for (const name of ['Screenshot', 'Picture-in-picture', 'Add to dataset']) {
			expect(screen.getByRole('button', { name })).toHaveAccessibleDescription(
				'Fetch a point cloud first.'
			)
		}

		await user.click(screen.getByRole('button', { name: 'Screenshot' }))
		expect(captureFrame).not.toHaveBeenCalled()

		await rerender({ emptyReason: undefined })
		expect(screen.getByRole('button', { name: 'Screenshot' })).not.toHaveAttribute('aria-disabled')
	})

	it('gives the splash reason over the reason its caller gives', async () => {
		await renderOpen({
			props: {
				running: false,
				emptyReason: 'Fetch a point cloud first.',
				onstart: () => {},
				captureFrame: async () => pngCapture,
			},
		})

		expect(screen.getByRole('button', { name: 'Screenshot' })).toHaveAccessibleDescription(
			'Press Start feed first.'
		)
	})

	it.each(['Screenshot', 'Add to dataset'])(
		'takes no capture and opens no dialog when %s is pressed on the splash',
		async (name) => {
			const user = userEvent.setup()
			const captureFrame = vi.fn(async () => pngCapture)
			const dataset = addToDataset()
			await renderOpen({
				props: { running: false, captureFrame, addToDataset: dataset, onstart: () => {} },
			})

			await user.click(screen.getByRole('button', { name }))

			expect(captureFrame).not.toHaveBeenCalled()
			expect(dataset.captureFrame).not.toHaveBeenCalled()
			expect(screen.queryByRole('dialog', { name: 'Add to dataset' })).not.toBeInTheDocument()
		}
	)

	it('moves focus to the frame when the start button it sat on goes away', async () => {
		const { rerender } = render(Host, { props: { running: false, onstart: () => {} } })
		screen.getByRole('button', { name: 'Start feed' }).focus()

		await rerender({ running: true, onstart: () => {} })

		expect(queryFrame()).toHaveFocus()
	})

	it('moves focus to the start button when a stop brings the splash back', async () => {
		const { rerender } = render(Host, {
			props: { running: true, withOverlay: true, onstart: () => {} },
		})

		screen.getByRole('button', { name: 'Legend' }).focus()

		await rerender({ running: false, onstart: () => {} })

		expect(screen.getByRole('button', { name: 'Start feed' })).toHaveFocus()
	})

	it('leaves focus alone when it was outside the frame', async () => {
		const { rerender } = render(Host, { props: { running: false, onstart: () => {} } })

		await rerender({ running: true, onstart: () => {} })

		expect(document.body).toHaveFocus()
	})

	it('keeps focus on the options button when the splash goes away', async () => {
		const props = { startAutomatically: false, onstart: () => {} }
		const { rerender } = render(Host, { props: { ...props, running: false } })
		frameOptionsButton(FRAME_LABEL).focus()

		await rerender({ ...props, running: true })

		expect(frameOptionsButton(FRAME_LABEL)).toHaveFocus()
	})

	it('moves focus to the panel when a stop removes the panel control it sat on', async () => {
		const props = { withRunningControl: true, startAutomatically: false, onstart: () => {} }
		const { rerender, panel } = await renderOpen({ props: { ...props, running: true } })
		within(panel).getByRole('button', { name: 'Resolution' }).focus()

		await rerender({ ...props, running: false })

		expect(panel).toHaveFocus()
	})

	it('holds Screenshot back with a reason while its capture is in flight', async () => {
		const user = userEvent.setup()
		stubDownloadClick()
		const capture = Promise.withResolvers<StubImagePayload>()
		await renderOpen({ props: { captureFrame: () => capture.promise } })
		const button = screen.getByRole('button', { name: 'Screenshot' })

		await user.click(button)

		expect(button).toHaveAttribute('aria-disabled', 'true')
		expect(button).toHaveAccessibleDescription('Wait for the screenshot in flight to finish.')
		expect(button).not.toHaveAttribute('aria-busy')
	})

	it('says it is saving the screenshot while its capture is in flight', async () => {
		const user = userEvent.setup()
		stubDownloadClick()
		const capture = Promise.withResolvers<StubImagePayload>()
		await renderOpen({ props: { captureFrame: () => capture.promise } })

		await user.click(screen.getByRole('button', { name: 'Screenshot' }))

		expect(statusLine()).toHaveTextContent('Saving screenshot')
	})

	it('says the screenshot saved once its capture settles', async () => {
		const user = userEvent.setup()
		stubDownloadClick()
		await renderOpen({ props: { captureFrame: async () => pngCapture } })

		await user.click(screen.getByRole('button', { name: 'Screenshot' }))
		await tick()

		expect(statusLine()).toHaveTextContent('Screenshot saved')
	})

	it('revokes the screenshot URL after the click task, not inside it', async () => {
		const user = userEvent.setup()
		const revoke = vi.spyOn(URL, 'revokeObjectURL')
		const revokedAtClick: number[] = []
		vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {
			revokedAtClick.push(revoke.mock.calls.length)
		})

		await renderOpen({ props: { captureFrame: async () => pngCapture } })

		await user.click(screen.getByRole('button', { name: 'Screenshot' }))

		await vi.waitFor(() => expect(revoke).toHaveBeenCalledOnce())
		expect(revokedAtClick).toEqual([0])
		expect(revoke).toHaveBeenCalledWith(expect.stringMatching(/^blob:/))
	})

	it('drops a Screenshot press while a capture is in flight, then frees the button', async () => {
		const user = userEvent.setup()
		const downloads = stubDownloadClick()
		const capture = Promise.withResolvers<StubImagePayload>()
		const captureFrame = vi.fn(() => capture.promise)
		await renderOpen({ props: { captureFrame } })
		const button = screen.getByRole('button', { name: 'Screenshot' })
		await user.click(button)

		await user.click(button)
		capture.resolve(pngCapture)
		await tick()

		expect(button).not.toHaveAttribute('aria-disabled')
		expect(captureFrame).toHaveBeenCalledOnce()
		expect(downloads).toHaveLength(1)
	})

	it('writes Screenshot failed to the status line when the capture rejects', async () => {
		const user = userEvent.setup()
		await renderOpen({
			props: {
				captureFrame: async () => {
					throw new Error('GetImages timed out')
				},
			},
		})

		await user.click(screen.getByRole('button', { name: 'Screenshot' }))
		await tick()

		expect(statusLine()).toHaveTextContent('Screenshot failed')
	})

	it('reports a failed screenshot to the section', async () => {
		const user = userEvent.setup()
		const { reporter, messages } = recordingReporter()
		await renderOpen({
			props: {
				reporter,
				captureFrame: async () => {
					throw new Error('GetImages timed out')
				},
			},
		})

		await user.click(screen.getByRole('button', { name: 'Screenshot' }))
		await tick()

		expect(messages()).toContain('GetImages timed out')
	})

	it('clears the reported error when a later screenshot succeeds', async () => {
		const user = userEvent.setup()
		stubDownloadClick()
		const { reporter, messages } = recordingReporter()
		const captureFrame = vi
			.fn<() => Promise<typeof pngCapture>>()
			.mockRejectedValueOnce(new Error('GetImages timed out'))
			.mockResolvedValue(pngCapture)

		await renderOpen({ props: { reporter, captureFrame } })
		const button = screen.getByRole('button', { name: 'Screenshot' })
		await user.click(button)
		await tick()
		expect(messages()).toContain('GetImages timed out')

		await user.click(button)
		await tick()

		expect(messages()).not.toContain('GetImages timed out')
	})
})

describe('MediaFrame picture-in-picture', () => {
	it.each(streamRows)(
		'holds the button back while picture-in-picture opens from $source',
		async ({ stream }) => {
			const user = userEvent.setup()
			stubPictureInPicture(() => new Promise(() => {}))
			await renderOpen({ props: { pictureInPicture: { key: 'camera-1', stream } } })
			const button = screen.getByRole('button', { name: 'Picture-in-picture' })

			await user.click(button)
			await tick()

			expect(button).toHaveAccessibleDescription('Wait for picture-in-picture to finish loading.')
		}
	)

	it.each(streamRows)(
		'says it is loading while picture-in-picture opens from $source',
		async ({ stream }) => {
			const user = userEvent.setup()
			stubPictureInPicture(() => new Promise(() => {}))
			await renderOpen({ props: { pictureInPicture: { key: 'camera-1', stream } } })

			await user.click(screen.getByRole('button', { name: 'Picture-in-picture' }))
			await tick()

			expect(statusLine()).toHaveTextContent('Loading picture-in-picture')
		}
	)

	it('clears the status line once picture-in-picture is open', async () => {
		const user = userEvent.setup()
		stubPictureInPicture(openingWindow)
		await renderOpen({ props: { pictureInPicture: { key: 'camera-1' } } })

		await user.click(screen.getByRole('button', { name: 'Picture-in-picture' }))
		await tick()

		expect(statusLine().textContent?.trim()).toBe('')
	})

	it('writes Picture-in-picture failed to the status line when pip errors', async () => {
		const user = userEvent.setup()
		stubPictureInPicture(() => Promise.reject(new Error('NotAllowedError')))
		await renderOpen({ props: { pictureInPicture: { key: 'camera-1' } } })

		await user.click(screen.getByRole('button', { name: 'Picture-in-picture' }))
		await tick()

		expect(statusLine()).toHaveTextContent('Picture-in-picture failed')
	})

	it('reports a failed picture-in-picture to the section', async () => {
		const user = userEvent.setup()
		const { reporter, messages } = recordingReporter()
		stubPictureInPicture(() => Promise.reject(new Error('NotAllowedError')))
		await renderOpen({ props: { reporter, pictureInPicture: { key: 'camera-1' } } })

		await user.click(screen.getByRole('button', { name: 'Picture-in-picture' }))
		await tick()

		expect(messages()).toContain('NotAllowedError')
	})
})

describe('MediaFrame options', () => {
	it('draws the options button over the bottom right corner of the media', async () => {
		render(Host, { props: { startAutomatically: false } })
		await document.fonts.ready

		const media = mediaBox().getBoundingClientRect()
		const button = frameOptionsButton(FRAME_LABEL).getBoundingClientRect()

		expect(button.right).toBeLessThanOrEqual(media.right)
		expect(button.bottom).toBeLessThanOrEqual(media.bottom)
		expect(button.left).toBeGreaterThan(media.left + media.width / 2)
		expect(button.top).toBeGreaterThan(media.top + media.height / 2)
	})

	it('draws the options button above the media under it', async () => {
		render(Host, { props: { startAutomatically: false } })
		await document.fonts.ready
		const button = frameOptionsButton(FRAME_LABEL)
		const { left, top, width, height } = button.getBoundingClientRect()

		const topmost = document.elementFromPoint(left + width / 2, top + height / 2)

		expect(button.contains(topmost)).toBe(true)
	})

	it('shows the options button on the splash', () => {
		render(Host, { props: { running: false, startAutomatically: false, onstart: () => {} } })

		expect(frameOptionsButton(FRAME_LABEL)).toBeVisible()
	})

	it('draws no options button for a frame with nothing to put in the panel', () => {
		render(MediaFrame, { props: { label: FRAME_LABEL, media: noop } })

		expect(screen.queryByRole('button', { name: 'GetImages options' })).not.toBeInTheDocument()
	})

	it('keeps the panel closed until the options button is pressed', () => {
		render(Host, { props: allControls() })

		expect(screen.queryByRole('dialog', { name: 'GetImages options' })).not.toBeInTheDocument()
		expect(screen.queryByRole('button', { name: 'Screenshot' })).not.toBeInTheDocument()
	})

	it('reserves no line under the media while the panel is closed', async () => {
		render(Host, { props: allControls() })
		await document.fonts.ready

		const frame = queryFrame().getBoundingClientRect()
		const media = mediaBox().getBoundingClientRect()

		expect(frame.height).toBe(media.height)
	})

	it('opens the panel when the options button is pressed', async () => {
		const user = userEvent.setup()
		render(Host, { props: allControls() })

		await user.click(frameOptionsButton(FRAME_LABEL))

		expect(frameOptionsPanel(FRAME_LABEL)).toBeVisible()
	})

	it('reaches the options button by Tab from the start button', async () => {
		const user = userEvent.setup()
		render(Host, { props: { running: false, startAutomatically: false, onstart: () => {} } })
		screen.getByRole('button', { name: 'Start feed' }).focus()

		await user.tab()

		expect(frameOptionsButton(FRAME_LABEL)).toHaveFocus()
	})

	it('closes the panel on Escape', async () => {
		const user = userEvent.setup()
		const { panel } = await renderOpen({ props: allControls() })
		within(panel).getByRole('checkbox', { name: 'Start feed automatically' }).focus()

		await user.keyboard('{Escape}')

		expect(screen.queryByRole('dialog', { name: 'GetImages options' })).not.toBeInTheDocument()
	})

	it('returns focus to the options button on Escape', async () => {
		const user = userEvent.setup()
		const { panel } = await renderOpen({ props: allControls() })
		within(panel).getByRole('checkbox', { name: 'Start feed automatically' }).focus()

		await user.keyboard('{Escape}')

		await vi.waitFor(() => expect(frameOptionsButton(FRAME_LABEL)).toHaveFocus())
	})

	it('draws the panel outside the media box, which would clip it', async () => {
		const { panel } = await renderOpen({ props: allControls() })

		expect(mediaBox().contains(panel)).toBe(false)
	})

	it('keeps the panel inside the viewport when the frame is 200 px tall', async () => {
		const { panel } = await renderOpen({
			props: { ...allControls(), paneClass: 'w-80', aspectRatio: '320 / 200' },
		})

		await document.fonts.ready

		await expect
			.poll(() => panel.getBoundingClientRect().top, { message: 'the panel is placed' })
			.toBeGreaterThanOrEqual(0)
		const { left, right, bottom } = panel.getBoundingClientRect()
		expect(left).toBeGreaterThanOrEqual(0)
		expect(right).toBeLessThanOrEqual(window.innerWidth)
		expect(bottom).toBeLessThanOrEqual(window.innerHeight)
	})

	it('fits every control within the panel, with no sideways scroll', async () => {
		const { panel } = await renderOpen({ props: allControls() })
		await document.fonts.ready

		expect(panel.scrollWidth).toBeLessThanOrEqual(panel.clientWidth)
	})

	it('shows the status in the panel, where the action was pressed', async () => {
		const user = userEvent.setup()
		stubDownloadClick()
		const { panel } = await renderOpen({ props: { captureFrame: async () => pngCapture } })

		await user.click(screen.getByRole('button', { name: 'Screenshot' }))
		await tick()

		expect(within(panel).getByText('Screenshot saved')).toBeVisible()
	})

	it('announces a status that lands after the panel closed', async () => {
		const user = userEvent.setup()
		stubDownloadClick()
		const capture = Promise.withResolvers<StubImagePayload>()
		await renderOpen({ props: { captureFrame: () => capture.promise } })
		await user.click(screen.getByRole('button', { name: 'Screenshot' }))
		await user.keyboard('{Escape}')

		capture.resolve(pngCapture)
		await tick()

		expect(statusLine()).toHaveAttribute('aria-live', 'polite')
		expect(statusLine()).toHaveTextContent('Screenshot saved')
	})

	it('keeps a failed screenshot reported after the panel closes', async () => {
		const user = userEvent.setup()
		const { reporter, messages } = recordingReporter()
		await renderOpen({
			props: {
				reporter,
				captureFrame: async () => {
					throw new Error('GetImages timed out')
				},
			},
		})

		await user.click(screen.getByRole('button', { name: 'Screenshot' }))
		await tick()

		await user.keyboard('{Escape}')

		expect(messages()).toContain('GetImages timed out')
	})
})

describe('MediaFrame options with the Add to dataset dialog', () => {
	it('closes the panel as the dialog opens', async () => {
		const user = userEvent.setup()
		await renderOpen({ props: { addToDataset: addToDataset() } })

		await user.click(screen.getByRole('button', { name: 'Add to dataset' }))

		await screen.findByRole('dialog', { name: 'Add to dataset' })
		expect(screen.queryByRole('dialog', { name: 'GetImages options' })).not.toBeInTheDocument()
	})

	it('keeps the dialog open after its panel closed', async () => {
		const user = userEvent.setup()
		await renderOpen({ props: { addToDataset: addToDataset() } })

		await user.click(screen.getByRole('button', { name: 'Add to dataset' }))

		expect(
			await screen.findByRole('img', { name: 'Preview of the capture from camera-1' })
		).toBeVisible()
	})

	it('returns focus to the options button when the dialog closes', async () => {
		const user = userEvent.setup()
		await renderOpen({ props: { addToDataset: addToDataset() } })
		await user.click(screen.getByRole('button', { name: 'Add to dataset' }))
		await screen.findByRole('img', { name: 'Preview of the capture from camera-1' })

		await user.click(screen.getByRole('button', { name: 'Cancel' }))

		await vi.waitFor(() => expect(frameOptionsButton(FRAME_LABEL)).toHaveFocus())
	})
})
