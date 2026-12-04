import { render, screen, within } from '@testing-library/svelte'
import { createHost } from '@viamrobotics/post-message-sdk/host'
import { ResourceName, RobotClient, Struct } from '@viamrobotics/sdk'
import { stubRobotClient } from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { createRawSnippet } from 'svelte'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Subject from '../CustomControl.svelte'
import WithSibling from './__fixtures__/WithSibling.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

vi.mock('@viamrobotics/post-message-sdk/host', async (importOriginal) => {
	const original = await importOriginal<typeof import('@viamrobotics/post-message-sdk/host')>()
	return { ...original, createHost: vi.fn(original.createHost) }
})

const IDLE_GUEST = '<p>Waiting</p>'

const READY = { protocol: 'viam-post-message', version: 1, type: 'ready' }

const guestSayingReady = `<script type="module">
	parent.postMessage(${JSON.stringify(READY)}, '*')
</script>`

const guestReportingHeight = (height: number) => `<script type="module">
	window.addEventListener('message', (event) => {
		if (event.data?.type === 'connect') {
			event.ports[0].postMessage({ type: 'size', width: 320, height: ${height} })
		}
	})
	parent.postMessage(${JSON.stringify(READY)}, '*')
</script>`

const guestSizedByReadings = `<script type="module">
	window.addEventListener('message', (event) => {
		if (event.data?.type !== 'connect') return
		const port = event.ports[0]
		port.onmessage = ({ data }) => {
			if (data.type === 'response') {
				port.postMessage({ type: 'size', width: 320, height: data.result.height })
			}
		}
		port.postMessage({
			type: 'request',
			id: 'readings',
			resource: event.data.resourceName,
			method: 'getReadings',
			args: [],
		})
	})
	parent.postMessage(${JSON.stringify(READY)}, '*')
</script>`

const guestStatingLayout = (layout: {
	minWidth?: number
	minHeight?: number
}) => `<script type="module">
	window.addEventListener('message', (event) => {
		if (event.data?.type === 'connect') {
			event.ports[0].postMessage({ type: 'layout', ...${JSON.stringify(layout)} })
		}
	})
	parent.postMessage(${JSON.stringify(READY)}, '*')
</script>`

const SENSORS = ['my-sensor', 'other-sensor']

const createRobot = (heights: Record<string, number> = {}) =>
	Object.assign(new RobotClient(), {
		createServiceClient: () => ({
			getReadings: ({ name }: { name: string }) => ({
				readings: Struct.fromJson({ height: heights[name] ?? 0 }).fields,
			}),
		}),
		resourceNames: () =>
			Promise.resolve(
				SENSORS.map(
					(name) =>
						new ResourceName({ namespace: 'rdk', type: 'component', subtype: 'sensor', name })
				)
			),
	})

const setRobot = (partID: string, robot: RobotClient | undefined) => {
	stubRobotClient(robot, { partID })
}

const renderSubject = (props: Partial<Parameters<typeof render<typeof Subject>>[1]> = {}) =>
	render(Subject, { partID: 'part-id', resourceName: 'my-sensor', html: IDLE_GUEST, ...props })

const getFrame = () => screen.getByTitle(/custom control for/iu)

const frameLoaded = () =>
	new Promise<void>((resolve) => {
		getFrame().addEventListener('load', () => resolve(), { once: true })
	})

const loadingBar = () => screen.queryByRole('progressbar', { name: 'Loading' })

beforeEach(() => {
	setRobot('part-id', createRobot())
})

describe('CustomControl', () => {
	it('sandboxes the iframe with allow-scripts and nothing else', () => {
		renderSubject()

		expect(getFrame().getAttribute('sandbox')).toBe('allow-scripts')
	})

	it('shows Loading progress before the guest reports a size', () => {
		renderSubject({ html: guestReportingHeight(300) })

		expect(screen.getByRole('progressbar', { name: 'Loading' })).toBeInTheDocument()
	})

	it.each([300, 5000])('sizes the iframe to a reported height of %d px', async (height) => {
		renderSubject({ html: guestReportingHeight(height) })

		await expect.poll(() => getComputedStyle(getFrame()).height).toBe(`${height}px`)
		expect(getFrame().style.height).toBe(`${height}px`)
		expect(loadingBar()).not.toBeInTheDocument()
	})

	it.each([
		{ name: 'an idle guest', html: IDLE_GUEST, heard: false },
		{ name: 'a guest that only says ready', html: guestSayingReady, heard: true },
		{
			name: 'a guest that only states a layout',
			html: guestStatingLayout({ minWidth: 240, minHeight: 144 }),
			heard: true,
		},
	])('keeps the frame at its default height for $name', async ({ html, heard }) => {
		renderSubject({ html })
		await frameLoaded()

		await expect.poll(() => loadingBar() === null, { message: 'loading ended' }).toBe(heard)
		expect(
			getComputedStyle(getFrame()).height,
			'the 160 px default height the widget documents for a guest that never reports a size'
		).toBe('160px')
		expect(getFrame().style.height).toBe('')
	})

	it('ends loading on the first message from a guest that reports no height', async () => {
		renderSubject({ html: guestSayingReady })

		expect(screen.getByRole('progressbar', { name: 'Loading' })).toBeInTheDocument()
		await expect.poll(() => loadingBar()).not.toBeInTheDocument()
	})

	it('keeps loading while the guest says nothing', async () => {
		renderSubject({ html: IDLE_GUEST })
		await frameLoaded()

		expect(screen.getByRole('progressbar', { name: 'Loading' })).toBeInTheDocument()
	})

	it('keeps loading when a message arrives from another window', async () => {
		renderSubject({ html: IDLE_GUEST })
		const markerSeen = new Promise<void>((resolve) => {
			const onMessage = (event: MessageEvent) => {
				if (event.data !== 'marker') return
				window.removeEventListener('message', onMessage)
				resolve()
			}
			window.addEventListener('message', onMessage)
		})

		window.postMessage(READY, '*')
		window.postMessage('marker', '*')
		await markerSeen

		expect(screen.getByRole('progressbar', { name: 'Loading' })).toBeInTheDocument()
	})

	it("applies the guest's stated minimums as the iframe's min sizes", async () => {
		renderSubject({ html: guestStatingLayout({ minWidth: 240, minHeight: 144 }) })

		await expect.poll(() => getFrame().style.minWidth).toBe('240px')
		expect(getFrame().style.minHeight).toBe('144px')
	})

	it("passes the guest's stated layout to onLayout", async () => {
		const onLayout = vi.fn()

		renderSubject({ html: guestStatingLayout({ minWidth: 240, minHeight: 144 }), onLayout })

		await vi.waitFor(() =>
			expect(onLayout).toHaveBeenCalledExactlyOnceWith({ minWidth: 240, minHeight: 144 })
		)
	})

	it('keeps the frame and the pane within the pane when the guest states a minWidth of 600', async () => {
		const { root } = await renderInPane<{ html: string }>(Subject, {
			props: { html: guestStatingLayout({ minWidth: 600 }) },
			partID: 'part-id',
			resourceName: 'my-sensor',
		})

		await expect
			.poll(() => getFrame().style.minWidth, {
				message:
					'the 320 px cap on a stated minWidth, MAX_STATED_MIN_WIDTH in bound-guest-layout.ts',
			})
			.toBe('320px')

		expect(
			getFrame().getBoundingClientRect().width,
			'frame width against the pane'
		).toBeLessThanOrEqual(root.clientWidth)
		expect(root.scrollWidth, 'widget root scroll width').toBeLessThanOrEqual(root.clientWidth)
	})

	it('renders the loading snippet in place of the default progress', () => {
		const loading = createRawSnippet(() => ({ render: () => '<p>Preparing control</p>' }))

		renderSubject({ loading })

		expect(screen.getByText('Preparing control')).toBeInTheDocument()
		expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
	})

	it('starts over with the new artifact when the html changes', async () => {
		const { rerender } = renderSubject({ html: guestReportingHeight(300) })
		await expect.poll(() => getComputedStyle(getFrame()).height).toBe('300px')

		await rerender({ html: IDLE_GUEST })

		expect(getFrame().style.height).toBe('')
		expect(screen.getByRole('progressbar')).toBeInTheDocument()
	})

	describe('when the robot or the resource changes', () => {
		it('starts the host once the robot becomes available', async () => {
			setRobot('part-id', undefined)
			renderSubject({ html: guestSizedByReadings })
			await frameLoaded()
			expect(getFrame().style.height, 'inline height before a robot exists').toBe('')

			setRobot('part-id', createRobot({ 'my-sensor': 120 }))

			await expect.poll(() => getComputedStyle(getFrame()).height).toBe('120px')
		})

		it('restarts the host when the resource name changes', async () => {
			setRobot('part-id', createRobot({ 'my-sensor': 120, 'other-sensor': 240 }))
			const { rerender } = renderSubject({ html: guestSizedByReadings })
			await expect.poll(() => getComputedStyle(getFrame()).height).toBe('120px')

			await rerender({ resourceName: 'other-sensor' })

			await expect.poll(() => getComputedStyle(getFrame()).height).toBe('240px')
		})

		it('restarts the host when the part changes', async () => {
			setRobot('part-id', createRobot({ 'my-sensor': 120 }))
			setRobot('other-part', createRobot({ 'my-sensor': 240 }))
			const { rerender } = renderSubject({ html: guestSizedByReadings })
			await expect.poll(() => getComputedStyle(getFrame()).height).toBe('120px')

			await rerender({ partID: 'other-part' })

			await expect.poll(() => getComputedStyle(getFrame()).height).toBe('240px')
		})
	})

	describe('inside a host section scope', () => {
		it('draws no error indicator of its own', () => {
			render(WithSibling, {
				partID: 'part-id',
				resourceName: 'my-sensor',
				html: IDLE_GUEST,
				inHostScope: true,
			})

			expect(screen.getAllByRole('button', { name: 'No errors' })).toHaveLength(1)
		})
	})

	describe('when the host cannot start', () => {
		const failToStart = () =>
			vi.mocked(createHost).mockImplementation(() => {
				throw new Error('no contentWindow')
			})

		it('renders the error snippet', () => {
			failToStart()
			const error = createRawSnippet<[{ failure: Error; reset: () => void }]>((props) => ({
				render: () => `<p>Custom failure: ${props().failure.message}</p>`,
			}))

			renderSubject({ error })

			expect(screen.getByRole('alert')).toHaveTextContent('Custom failure: no contentWindow')
			expect(screen.queryByTitle(/custom control for my-sensor/iu)).not.toBeInTheDocument()
		})

		it('renders the control again when the error snippet calls reset', async () => {
			vi.mocked(createHost).mockImplementationOnce(() => {
				throw new Error('no contentWindow')
			})
			const error = createRawSnippet<[{ failure: Error; reset: () => void }]>((props) => ({
				render: () => '<button>Try again</button>',
				setup: (button) => {
					button.addEventListener('click', props().reset)
				},
			}))
			renderSubject({ error })

			screen.getByRole('button', { name: 'Try again' }).click()

			await expect
				.poll(() => screen.queryByTitle(/custom control for my-sensor/iu))
				.toBeInTheDocument()
			expect(screen.queryByRole('alert')).not.toBeInTheDocument()
		})

		it('leaves the rest of the page rendered', () => {
			failToStart()

			render(WithSibling, { partID: 'part-id', resourceName: 'my-sensor', html: IDLE_GUEST })

			expect(screen.getByRole('alert')).toBeInTheDocument()
			expect(screen.getByTestId('sibling')).toBeInTheDocument()
		})

		it('counts a failed start in the section indicator', () => {
			failToStart()

			renderSubject()

			expect(screen.getByRole('button', { name: /1 error/u })).toBeInTheDocument()
		})

		it('counts a failed start in the host indicator inside a host scope', () => {
			failToStart()

			render(WithSibling, {
				partID: 'part-id',
				resourceName: 'my-sensor',
				html: IDLE_GUEST,
				inHostScope: true,
			})

			expect(screen.getAllByRole('button', { name: /1 error/u })).toHaveLength(1)
		})

		it('draws nothing inside the alert box', () => {
			failToStart()

			renderSubject()

			expect(screen.getByRole('alert').children).toHaveLength(0)
		})

		it('does not report to the indicator when the error snippet renders', () => {
			failToStart()
			const error = createRawSnippet<[{ failure: Error; reset: () => void }]>(() => ({
				render: () => '<p>Host failure</p>',
			}))

			renderSubject({ error })

			expect(within(screen.getByRole('alert')).getByText('Host failure')).toBeInTheDocument()
			expect(screen.getByRole('button', { name: 'No errors' })).toBeInTheDocument()
		})
	})
})
