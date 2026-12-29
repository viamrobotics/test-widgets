import { render, screen, within } from '@testing-library/svelte'
import { createHost } from '@viamrobotics/post-message-sdk/host'
import { ResourceName, RobotClient, Struct } from '@viamrobotics/sdk'
import { stubRobotClient } from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { createRawSnippet } from 'svelte'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { ControlFailure } from '../control-failure'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../CustomControl.svelte'
import WithSibling from './fixtures/WithSibling.svelte'

const idleGuest = '<p>Waiting</p>'

const ready = { protocol: 'viam-post-message', version: 1, type: 'ready' }

const guestSayingReady = `<script type="module">
	parent.postMessage(${JSON.stringify(ready)}, '*')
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
	parent.postMessage(${JSON.stringify(ready)}, '*')
</script>`

const sensors = ['my-sensor', 'other-sensor']

function guestReportingHeight(height: number) {
	return `<script type="module">
	window.addEventListener('message', (event) => {
		if (event.data?.type === 'connect') {
			event.ports[0].postMessage({ type: 'size', width: 320, height: ${height} })
		}
	})
	parent.postMessage(${JSON.stringify(ready)}, '*')
</script>`
}

function failToStart() {
	vi.mocked(createHost).mockImplementation(() => {
		throw new Error('no contentWindow')
	})
}

function guestStatingLayout(layout: { minWidth?: number; minHeight?: number }) {
	return `<script type="module">
	window.addEventListener('message', (event) => {
		if (event.data?.type === 'connect') {
			event.ports[0].postMessage({ type: 'layout', ...${JSON.stringify(layout)} })
		}
	})
	parent.postMessage(${JSON.stringify(ready)}, '*')
</script>`
}

function createRobot(heights: Record<string, number> = {}) {
	return Object.assign(new RobotClient(), {
		createServiceClient: () => ({
			getReadings: ({ name }: { name: string }) => ({
				readings: Struct.fromJson({ height: heights[name] ?? 0 }).fields,
			}),
		}),
		resourceNames: () =>
			Promise.resolve(
				sensors.map(
					(name) =>
						new ResourceName({ namespace: 'rdk', type: 'component', subtype: 'sensor', name })
				)
			),
	})
}

function setRobot(partID: string, robot: RobotClient | undefined) {
	stubRobotClient(robot, { partID })
}

function renderSubject(props: Partial<Parameters<typeof render<typeof Subject>>[1]> = {}) {
	return render(Subject, {
		partID: 'part-id',
		resourceName: 'my-sensor',
		html: idleGuest,
		...props,
	})
}

function queryFrame() {
	return screen.getByTitle(/custom control for/iu)
}

function frameLoaded() {
	return new Promise<void>((resolve) => {
		queryFrame().addEventListener('load', () => resolve(), { once: true })
	})
}

function loadingBar() {
	return screen.queryByRole('progressbar', { name: 'Loading' })
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

vi.mock('@viamrobotics/post-message-sdk/host', async (importOriginal) => {
	const original = await importOriginal<typeof import('@viamrobotics/post-message-sdk/host')>()
	return { ...original, createHost: vi.fn(original.createHost) }
})

beforeEach(() => {
	setRobot('part-id', createRobot())
})

describe('CustomControl', () => {
	it('sandboxes the iframe with allow-scripts and nothing else', () => {
		renderSubject()

		expect(queryFrame().getAttribute('sandbox')).toBe('allow-scripts')
	})

	it('shows Loading progress before the guest reports a size', () => {
		renderSubject({ html: guestReportingHeight(300) })

		expect(screen.getByRole('progressbar', { name: 'Loading' })).toBeInTheDocument()
	})

	it.each([300, 5000])('sizes the iframe to a reported height of %d px', async (height) => {
		renderSubject({ html: guestReportingHeight(height) })

		await expect.poll(() => getComputedStyle(queryFrame()).height).toBe(`${height}px`)
		expect(queryFrame().style.height).toBe(`${height}px`)
		expect(loadingBar()).not.toBeInTheDocument()
	})

	it.each([
		{ name: 'an idle guest', html: idleGuest, heard: false },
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
			getComputedStyle(queryFrame()).height,
			'the 160 px default height the widget documents for a guest that never reports a size'
		).toBe('160px')

		expect(queryFrame().style.height).toBe('')
	})

	it('ends loading on the first message from a guest that reports no height', async () => {
		renderSubject({ html: guestSayingReady })

		expect(screen.getByRole('progressbar', { name: 'Loading' })).toBeInTheDocument()
		await expect.poll(() => loadingBar()).not.toBeInTheDocument()
	})

	it('keeps loading while the guest says nothing', async () => {
		renderSubject({ html: idleGuest })
		await frameLoaded()

		expect(screen.getByRole('progressbar', { name: 'Loading' })).toBeInTheDocument()
	})

	it('keeps loading when a message arrives from another window', async () => {
		renderSubject({ html: idleGuest })
		const markerSeen = new Promise<void>((resolve) => {
			function onMessage(event: MessageEvent) {
				if (event.data !== 'marker') return
				window.removeEventListener('message', onMessage)
				resolve()
			}

			window.addEventListener('message', onMessage)
		})

		window.postMessage(ready, '*')
		window.postMessage('marker', '*')
		await markerSeen

		expect(screen.getByRole('progressbar', { name: 'Loading' })).toBeInTheDocument()
	})

	it("applies the guest's stated minimums as the iframe's min sizes", async () => {
		renderSubject({ html: guestStatingLayout({ minWidth: 240, minHeight: 144 }) })

		await expect.poll(() => queryFrame().style.minWidth).toBe('240px')
		expect(queryFrame().style.minHeight).toBe('144px')
	})

	it("passes the guest's stated layout to onlayout", async () => {
		const onlayout = vi.fn()

		renderSubject({ html: guestStatingLayout({ minWidth: 240, minHeight: 144 }), onlayout })

		await vi.waitFor(() =>
			expect(onlayout).toHaveBeenCalledExactlyOnceWith({ minWidth: 240, minHeight: 144 })
		)
	})

	it('keeps the frame and the pane within the pane when the guest states a minWidth of 600', async () => {
		const { root } = await renderInPane<{ html: string }>(Subject, {
			props: { html: guestStatingLayout({ minWidth: 600 }) },
			partID: 'part-id',
			resourceName: 'my-sensor',
		})

		await expect
			.poll(() => queryFrame().style.minWidth, {
				message:
					'the 320 px cap on a stated minWidth, MAX_STATED_MIN_WIDTH in bound-guest-layout.ts',
			})
			.toBe('320px')

		expect(
			queryFrame().getBoundingClientRect().width,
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
		await expect.poll(() => getComputedStyle(queryFrame()).height).toBe('300px')

		await rerender({ html: idleGuest })

		expect(queryFrame().style.height).toBe('')
		expect(screen.getByRole('progressbar')).toBeInTheDocument()
	})

	describe('when the robot or the resource changes', () => {
		it('starts the host once the robot becomes available', async () => {
			setRobot('part-id', undefined)
			renderSubject({ html: guestSizedByReadings })
			await frameLoaded()
			expect(queryFrame().style.height, 'inline height before a robot exists').toBe('')

			setRobot('part-id', createRobot({ 'my-sensor': 120 }))

			await expect.poll(() => getComputedStyle(queryFrame()).height).toBe('120px')
		})

		it('restarts the host when the resource name changes', async () => {
			setRobot('part-id', createRobot({ 'my-sensor': 120, 'other-sensor': 240 }))
			const { rerender } = renderSubject({ html: guestSizedByReadings })
			await expect.poll(() => getComputedStyle(queryFrame()).height).toBe('120px')

			await rerender({ resourceName: 'other-sensor' })

			await expect.poll(() => getComputedStyle(queryFrame()).height).toBe('240px')
		})

		it('restarts the host when the part changes', async () => {
			setRobot('part-id', createRobot({ 'my-sensor': 120 }))
			setRobot('other-part', createRobot({ 'my-sensor': 240 }))
			const { rerender } = renderSubject({ html: guestSizedByReadings })
			await expect.poll(() => getComputedStyle(queryFrame()).height).toBe('120px')

			await rerender({ partID: 'other-part' })

			await expect.poll(() => getComputedStyle(queryFrame()).height).toBe('240px')
		})
	})

	describe('the heading', () => {
		it('names the control and its indicator by the model', () => {
			renderSubject({ model: 'acme:weather:station' })

			expect(screen.getByRole('heading', { name: 'station Control' })).toBeInTheDocument()
			expect(screen.getByRole('button', { name: 'station Control: No errors' })).toBeInTheDocument()
		})

		it('reads Custom control without a model', () => {
			renderSubject()

			expect(screen.getByRole('heading', { name: 'Custom control' })).toBeInTheDocument()
		})
	})

	describe('inside a host section scope', () => {
		it('draws no heading of its own', () => {
			render(WithSibling, {
				partID: 'part-id',
				resourceName: 'my-sensor',
				html: idleGuest,
				inHostScope: true,
			})

			expect(screen.queryByRole('heading', { name: 'Custom control' })).not.toBeInTheDocument()
		})

		it('draws no error indicator of its own', () => {
			render(WithSibling, {
				partID: 'part-id',
				resourceName: 'my-sensor',
				html: idleGuest,
				inHostScope: true,
			})

			expect(screen.getAllByRole('button', { name: 'No errors' })).toHaveLength(1)
		})
	})

	describe('when the host cannot start', () => {
		it('renders the error snippet', () => {
			failToStart()
			const error = createRawSnippet<[ControlFailure]>((props) => ({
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

			const error = createRawSnippet<[ControlFailure]>((props) => ({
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

			render(WithSibling, { partID: 'part-id', resourceName: 'my-sensor', html: idleGuest })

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
				html: idleGuest,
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
			const error = createRawSnippet<[ControlFailure]>(() => ({
				render: () => '<p>Host failure</p>',
			}))

			renderSubject({ error })

			expect(within(screen.getByRole('alert')).getByText('Host failure')).toBeInTheDocument()
			expect(screen.getByRole('button', { name: 'Custom control: No errors' })).toBeInTheDocument()
		})
	})
})
