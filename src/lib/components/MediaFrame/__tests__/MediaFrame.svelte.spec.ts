import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { createRawSnippet, tick } from 'svelte'
import { describe, expect, it, vi } from 'vitest'

import type { SectionErrorReporter } from '../../Section/section-error-reporter'

import { MediaFrame } from '../index'
import MediaFrameFit from '../MediaFrameFit.svelte'
import { fixedFit } from './__fixtures__/fixed-fit'
import Host from './__fixtures__/MediaFrameHost.svelte'

vi.mock('@viamrobotics/svelte-sdk', async () => ({
	...(await import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')),
	createStreamClient: () => ({ mediaStream: undefined }),
}))

type Scope = ReturnType<typeof within>

const PNG_CAPTURE = { binaryData: new Uint8Array([1, 2, 3]), mimeType: 'image/png' }

const addToDataset = () => ({
	capture: vi.fn(async () => PNG_CAPTURE),
	onConfirm: vi.fn(async () => {}),
	resourceName: 'camera-1',
	methodName: 'getImages',
})

const getFrame = () => screen.getByRole('group', { name: 'GetImages' })

const statusLine = () => screen.getByTestId('status-line')

const follows = (first: HTMLElement, second: HTMLElement) =>
	Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING)

const recordingReporter = () => {
	const reported: (() => Error | null)[] = []
	const reporter: SectionErrorReporter = {
		report: (getError) => {
			reported.push(getError)
			return () => {}
		},
	}
	return { reporter, messages: () => reported.map((getError) => getError()?.message) }
}

const stubDownloadClick = () => {
	const downloads: string[] = []
	vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
		this: HTMLAnchorElement
	) {
		downloads.push(this.download)
	})
	return downloads
}

describe('MediaFrame', () => {
	it('renders the media and an empty status line when no part is rendered', () => {
		render(Host)

		expect(within(getFrame()).getByTestId('media')).toBeVisible()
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

		expect(within(getFrame()).getByText('30.0fps')).toBeVisible()
	})

	it.each([
		{
			part: 'StartAutomatically',
			props: () => ({ startAutomatically: false }),
			find: (frame: Scope) => frame.getByRole('checkbox', { name: 'Start feed automatically' }),
		},
		{
			part: 'CursorPosition',
			props: () => ({ cursorPosition: false }),
			find: (frame: Scope) => frame.getByRole('checkbox', { name: 'Mouse position tooltip' }),
		},
		{
			part: 'Screenshot',
			props: () => ({ screenshot: async () => PNG_CAPTURE }),
			find: (frame: Scope) =>
				within(frame.getByRole('group', { name: 'Actions' })).getByRole('button', {
					name: 'Screenshot',
				}),
		},
		{
			part: 'PictureInPicture',
			props: () => ({ pictureInPicture: { key: 'camera-1' } }),
			find: (frame: Scope) =>
				within(frame.getByRole('group', { name: 'Actions' })).getByRole('button', {
					name: 'Picture-in-picture',
				}),
		},
		{
			part: 'AddToDataset',
			props: () => ({ addToDataset: addToDataset() }),
			find: (frame: Scope) =>
				within(frame.getByRole('group', { name: 'Actions' })).getByRole('button', {
					name: 'Add to dataset',
				}),
		},
		{
			part: 'Fit',
			props: () => ({ fit: fixedFit('keep-ratio') }),
			find: (frame: Scope) => frame.getByRole('combobox', { name: 'Fit' }),
		},
		{
			part: 'overlay',
			props: () => ({ withOverlay: true }),
			find: (frame: Scope) => frame.getByTestId('overlay'),
		},
		{
			part: 'children',
			props: () => ({ withChildren: true }),
			find: (frame: Scope) => frame.getByTestId('host-controls'),
		},
	])('renders $part inside the frame when the host chooses it', async ({ props, find }) => {
		render(Host, { props: props() })
		await tick()

		expect(find(within(getFrame()))).toBeVisible()
	})

	it('draws the host children, then the status line, after the media, with Fit before the children', () => {
		render(Host, { props: { withChildren: true, fit: fixedFit('keep-ratio') } })

		const media = screen.getByTestId('media')
		const fit = screen.getByRole('combobox', { name: 'Fit' })
		const children = screen.getByTestId('host-controls')

		expect(follows(media, fit)).toBe(true)
		expect(follows(fit, children)).toBe(true)
		expect(follows(children, statusLine())).toBe(true)
	})

	it('draws the source first under the media, before Fit and the host children', () => {
		render(Host, { props: { withSource: true, withChildren: true, fit: fixedFit('keep-ratio') } })

		const media = screen.getByTestId('media')
		const source = screen.getByTestId('host-source')
		const fit = screen.getByRole('combobox', { name: 'Fit' })
		const children = screen.getByTestId('host-controls')

		expect(follows(media, source)).toBe(true)
		expect(follows(source, fit)).toBe(true)
		expect(follows(fit, children)).toBe(true)
	})

	it('draws Fit in the actions row when wide', async () => {
		render(Host, {
			props: {
				screenshot: async () => PNG_CAPTURE,
				fit: fixedFit('keep-ratio'),
				paneClass: 'w-[672px]',
			},
		})
		await document.fonts.ready

		const actions = screen.getByRole('group', { name: 'Actions' }).getBoundingClientRect()
		const fit = screen.getByRole('combobox', { name: 'Fit' }).getBoundingClientRect()

		expect(fit.bottom).toBeGreaterThan(actions.top)
		expect(fit.top).toBeLessThan(actions.bottom)
	})

	it('draws both checkboxes in one row below the actions when wide', async () => {
		render(Host, {
			props: {
				screenshot: async () => PNG_CAPTURE,
				startAutomatically: false,
				cursorPosition: false,
				paneClass: 'w-[672px]',
			},
		})
		await document.fonts.ready

		const actions = screen.getByRole('group', { name: 'Actions' }).getBoundingClientRect()
		const start = screen
			.getByRole('checkbox', { name: 'Start feed automatically' })
			.getBoundingClientRect()
		const cursor = screen
			.getByRole('checkbox', { name: 'Mouse position tooltip' })
			.getBoundingClientRect()

		expect(Math.abs(cursor.top - start.top)).toBeLessThan(start.height)
		expect(start.top).toBeGreaterThanOrEqual(actions.bottom)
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
		render(Host, { props: { startAutomatically: false } })

		await user.click(screen.getByRole('checkbox', { name: 'Start feed automatically' }))

		expect(screen.getByTestId('start-automatically')).toHaveTextContent('true')
	})

	it('writes Mouse position tooltip back to its binding', async () => {
		const user = userEvent.setup()
		render(Host, { props: { cursorPosition: true } })

		await user.click(screen.getByRole('checkbox', { name: 'Mouse position tooltip' }))

		expect(screen.getByTestId('cursor-position')).toHaveTextContent('false')
	})

	it('hides Picture-in-picture in Firefox', async () => {
		vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
			'Mozilla/5.0 (Macintosh; rv:132.0) Gecko/20100101 Firefox/132.0'
		)
		render(Host, { props: { pictureInPicture: { key: 'camera-1' } } })
		await tick()

		expect(screen.queryByRole('button', { name: 'Picture-in-picture' })).not.toBeInTheDocument()
	})

	it('shows Picture-in-picture in another browser', async () => {
		render(Host, { props: { pictureInPicture: { key: 'camera-1' } } })
		await tick()

		expect(screen.getByRole('button', { name: 'Picture-in-picture' })).toBeVisible()
	})

	const noop = createRawSnippet(() => ({ render: () => '<i></i>' }))

	it.each([
		{
			part: 'Screenshot',
			draw: () => render(MediaFrame.Screenshot, { props: { screenshot: async () => PNG_CAPTURE } }),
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
		expect(draw).toThrow(`MediaFrame.${part} must be used inside MediaFrame.Root.`)
	})
})

describe('MediaFrame splash', () => {
	const splashProps = () => ({
		running: false,
		onStart: vi.fn(),
		startLabel: 'Start point cloud',
		fps: 12,
		screenshot: async () => PNG_CAPTURE,
		pictureInPicture: { key: 'camera-1' },
		addToDataset: addToDataset(),
		withOverlay: true,
	})

	it.each(['Screenshot', 'Picture-in-picture', 'Add to dataset'])(
		'holds %s back until the media runs',
		async (name) => {
			render(Host, { props: splashProps() })
			await tick()

			expect(screen.getByRole('button', { name })).toHaveAttribute('aria-disabled', 'true')
		}
	)

	it('hides the overlay and the fps until the media runs', () => {
		render(Host, { props: splashProps() })

		expect(screen.queryByTestId('overlay')).not.toBeInTheDocument()
		expect(screen.queryByText('12.0fps')).not.toBeInTheDocument()
	})

	it('calls onStart when the start button is pressed', async () => {
		const user = userEvent.setup()
		const props = splashProps()
		render(Host, { props })

		await user.click(screen.getByRole('button', { name: 'Start point cloud' }))

		expect(props.onStart).toHaveBeenCalledOnce()
	})

	it('reads Start feed by default', () => {
		render(Host, { props: { running: false, onStart: vi.fn() } })

		expect(screen.getByRole('button', { name: 'Start feed' })).toBeVisible()
	})

	it('shows no splash without onStart', () => {
		render(Host, { props: { running: false } })

		expect(screen.queryByRole('button', { name: 'Start feed' })).not.toBeInTheDocument()
	})

	it('shows no splash once running', () => {
		render(Host, { props: { running: true, onStart: vi.fn() } })

		expect(screen.queryByRole('button', { name: 'Start feed' })).not.toBeInTheDocument()
	})
})

describe('MediaFrame actions', () => {
	it('saves the screenshot under the label, the time, and the extension', async () => {
		const user = userEvent.setup()
		const downloads = stubDownloadClick()
		render(Host, {
			props: {
				label: 'GetImages',
				screenshot: async () => ({ binaryData: new Uint8Array([1]), mimeType: 'image/jpeg' }),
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
			render(Host, {
				props: {
					running: false,
					onStart: () => {},
					startLabel: 'Start point cloud',
					screenshot: async () => PNG_CAPTURE,
					pictureInPicture: { key: 'camera-1' },
					addToDataset: addToDataset(),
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

	it.each(['Screenshot', 'Add to dataset'])(
		'takes no capture and opens no dialog when %s is pressed on the splash',
		async (name) => {
			const user = userEvent.setup()
			const screenshot = vi.fn(async () => PNG_CAPTURE)
			const dataset = addToDataset()
			render(Host, {
				props: { running: false, onStart: () => {}, screenshot, addToDataset: dataset },
			})

			await user.click(screen.getByRole('button', { name }))

			expect(screenshot).not.toHaveBeenCalled()
			expect(dataset.capture).not.toHaveBeenCalled()
			expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
		}
	)

	it('moves focus to the frame when the start button it sat on goes away', async () => {
		const { rerender } = render(Host, { props: { running: false, onStart: () => {} } })
		screen.getByRole('button', { name: 'Start feed' }).focus()

		await rerender({ running: true, onStart: () => {} })

		expect(getFrame()).toHaveFocus()
	})

	it('moves focus to the start button when a stop brings the splash back', async () => {
		const { rerender } = render(Host, {
			props: { running: true, onStart: () => {}, withOverlay: true },
		})
		screen.getByRole('button', { name: 'Legend' }).focus()

		await rerender({ running: false, onStart: () => {} })

		expect(screen.getByRole('button', { name: 'Start feed' })).toHaveFocus()
	})

	it('leaves focus alone when it was outside the frame', async () => {
		const { rerender } = render(Host, { props: { running: false, onStart: () => {} } })

		await rerender({ running: true, onStart: () => {} })

		expect(document.body).toHaveFocus()
	})

	it('holds Screenshot back with a reason while its capture is in flight', async () => {
		const user = userEvent.setup()
		stubDownloadClick()
		const capture = Promise.withResolvers<{ binaryData: Uint8Array; mimeType: string }>()
		render(Host, { props: { screenshot: () => capture.promise } })
		const button = screen.getByRole('button', { name: 'Screenshot' })

		await user.click(button)

		expect(button).toHaveAttribute('aria-disabled', 'true')
		expect(button).toHaveAccessibleDescription('Wait for the screenshot in flight to finish.')
		expect(button).not.toHaveAttribute('aria-busy')
	})

	it('says it is saving the screenshot while its capture is in flight', async () => {
		const user = userEvent.setup()
		stubDownloadClick()
		const capture = Promise.withResolvers<{ binaryData: Uint8Array; mimeType: string }>()
		render(Host, { props: { screenshot: () => capture.promise } })

		await user.click(screen.getByRole('button', { name: 'Screenshot' }))

		expect(statusLine()).toHaveTextContent('Saving screenshot')
	})

	it('says the screenshot saved once its capture settles', async () => {
		const user = userEvent.setup()
		stubDownloadClick()
		render(Host, { props: { screenshot: async () => PNG_CAPTURE } })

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
		render(Host, { props: { screenshot: async () => PNG_CAPTURE } })

		await user.click(screen.getByRole('button', { name: 'Screenshot' }))

		await vi.waitFor(() => expect(revoke).toHaveBeenCalledOnce())
		expect(revokedAtClick).toEqual([0])
		expect(revoke).toHaveBeenCalledWith(expect.stringMatching(/^blob:/))
	})

	it('drops a Screenshot press while a capture is in flight, then frees the button', async () => {
		const user = userEvent.setup()
		const downloads = stubDownloadClick()
		const capture = Promise.withResolvers<{ binaryData: Uint8Array; mimeType: string }>()
		const screenshot = vi.fn(() => capture.promise)
		render(Host, { props: { screenshot } })
		const button = screen.getByRole('button', { name: 'Screenshot' })
		await user.click(button)

		await user.click(button)
		capture.resolve(PNG_CAPTURE)
		await tick()

		expect(button).not.toHaveAttribute('aria-disabled')
		expect(screenshot).toHaveBeenCalledOnce()
		expect(downloads).toHaveLength(1)
	})

	it('writes Screenshot failed to the status line when the capture rejects', async () => {
		const user = userEvent.setup()
		render(Host, {
			props: {
				screenshot: async () => {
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
		render(Host, {
			props: {
				reporter,
				screenshot: async () => {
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
		const screenshot = vi
			.fn<() => Promise<typeof PNG_CAPTURE>>()
			.mockRejectedValueOnce(new Error('GetImages timed out'))
			.mockResolvedValue(PNG_CAPTURE)
		render(Host, { props: { reporter, screenshot } })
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
	const stubPictureInPicture = (open: () => Promise<PictureInPictureWindow>) => {
		vi.spyOn(HTMLMediaElement.prototype, 'readyState', 'get').mockReturnValue(
			HTMLMediaElement.HAVE_ENOUGH_DATA
		)
		vi.spyOn(HTMLVideoElement.prototype, 'requestPictureInPicture').mockImplementation(open)
	}

	const openingWindow = () =>
		Promise.resolve(Object.assign(new EventTarget(), { width: 1, height: 1, onresize: null }))

	const streamRows = [
		{ source: 'a host stream', stream: () => document.createElement('canvas').captureStream() },
		{ source: 'no host stream', stream: undefined },
	]

	it.each(streamRows)(
		'holds the button back while picture-in-picture opens from $source',
		async ({ stream }) => {
			const user = userEvent.setup()
			stubPictureInPicture(() => new Promise(() => {}))
			render(Host, { props: { pictureInPicture: { key: 'camera-1', stream } } })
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
			render(Host, { props: { pictureInPicture: { key: 'camera-1', stream } } })

			await user.click(screen.getByRole('button', { name: 'Picture-in-picture' }))
			await tick()

			expect(statusLine()).toHaveTextContent('Loading picture-in-picture')
		}
	)

	it('clears the status line once picture-in-picture is open', async () => {
		const user = userEvent.setup()
		stubPictureInPicture(openingWindow)
		render(Host, { props: { pictureInPicture: { key: 'camera-1' } } })

		await user.click(screen.getByRole('button', { name: 'Picture-in-picture' }))
		await tick()

		expect(statusLine().textContent?.trim()).toBe('')
	})

	it('writes Picture-in-picture failed to the status line when pip errors', async () => {
		const user = userEvent.setup()
		stubPictureInPicture(() => Promise.reject(new Error('NotAllowedError')))
		render(Host, { props: { pictureInPicture: { key: 'camera-1' } } })

		await user.click(screen.getByRole('button', { name: 'Picture-in-picture' }))
		await tick()

		expect(statusLine()).toHaveTextContent('Picture-in-picture failed')
	})

	it('reports a failed picture-in-picture to the section', async () => {
		const user = userEvent.setup()
		const { reporter, messages } = recordingReporter()
		stubPictureInPicture(() => Promise.reject(new Error('NotAllowedError')))
		render(Host, { props: { reporter, pictureInPicture: { key: 'camera-1' } } })

		await user.click(screen.getByRole('button', { name: 'Picture-in-picture' }))
		await tick()

		expect(messages()).toContain('NotAllowedError')
	})
})

describe('MediaFrame in a 320 px pane', () => {
	it('fits the frame root and the pane within 320 px with every control on', async () => {
		render(Host, {
			props: {
				paneClass: 'w-80',
				fps: 30,
				startAutomatically: true,
				screenshot: async () => PNG_CAPTURE,
				pictureInPicture: { key: 'camera-1' },
				addToDataset: addToDataset(),
				cursorPosition: false,
				fit: fixedFit('keep-ratio'),
				withOverlay: true,
				withChildren: true,
			},
		})
		await document.fonts.ready
		const pane = screen.getByTestId('pane')
		const root = pane.firstElementChild
		if (!(root instanceof HTMLElement)) throw new Error('The frame rendered no root element')

		expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth).toBeLessThanOrEqual(pane.clientWidth)
	})
})
