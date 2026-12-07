import { ResourceName, RobotClient, Struct } from '@viamrobotics/sdk'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { createControlHost, createSizeHandler } from '../create-control-host'

const sensorName = 'my-sensor'

const otherResource = 'other-resource'

const guest = `<!doctype html>
<html>
	<body>
		<script type="module">
			const log = []
			const record = (entry) => {
				log.push(entry)
				document.title = JSON.stringify(log)
			}
			let port
			document.title = JSON.stringify(log)
			window.addEventListener('message', (event) => {
				const { data } = event
				if (data?.type === 'connect') {
					port = event.ports[0]
					port.onmessage = (reply) => record({ port: reply.data })
					record({ connect: { ports: event.ports.length, resourceName: data.resourceName } })
				} else if (data?.command === 'send') {
					port.postMessage(data.message)
				} else if (data?.command === 'mark') {
					record({ mark: data.id })
				}
			})
		</script>
	</body>
</html>`

const sensorService = {
	getReadings: () => ({ readings: Struct.fromJson({ temperature: 21.5 }).fields }),
}

const connect = { connect: { ports: 1, resourceName: sensorName } }

const disconnect = { port: { type: 'disconnect' } }

const teardowns: (() => void)[] = []

function createFakeRobot() {
	return Object.assign(new RobotClient(), {
		createServiceClient: () => sensorService,
		resourceNames: () =>
			Promise.resolve(
				[sensorName, otherResource].map(
					(name) =>
						new ResourceName({ namespace: 'rdk', type: 'component', subtype: 'sensor', name })
				)
			),
	})
}

function readingsRequest(id: string, resource = sensorName) {
	return {
		type: 'request',
		id,
		resource,
		method: 'getReadings',
		args: [],
	}
}

function readLog(iframe: HTMLIFrameElement): unknown {
	const title = iframe.contentDocument?.title
	return title ? JSON.parse(title) : []
}

function sendFromGuest(iframe: HTMLIFrameElement, message: unknown) {
	iframe.contentWindow?.postMessage({ command: 'send', message }, '*')
}

function markInGuest(iframe: HTMLIFrameElement, id: string) {
	iframe.contentWindow?.postMessage({ command: 'mark', id }, '*')
}

async function startAndConnectAgain(
	iframe: HTMLIFrameElement,
	controlHost: ReturnType<typeof createControlHost>
) {
	controlHost.start()
	await expect
		.poll(() => {
			const log = readLog(iframe)
			return Array.isArray(log) ? log.filter((entry) => 'connect' in entry).length : 0
		})
		.toBe(2)
}

async function setup({ withRobot = true, withIframe = true } = {}) {
	const iframe = document.createElement('iframe')
	iframe.srcdoc = guest
	document.body.append(iframe)
	await expect.poll(() => iframe.contentDocument?.title).toBe('[]')

	const robot = withRobot ? createFakeRobot() : undefined
	const onHeight = vi.fn()
	const onLayout = vi.fn()
	const controlHost = createControlHost({
		onHeight,
		onLayout,
		getRobot: () => robot,
		getIframe: () => (withIframe ? iframe : undefined),
		resourceName: () => sensorName,
	})

	teardowns.push(controlHost.stop, () => iframe.remove())

	async function startAndConnect() {
		controlHost.start()
		await expect.poll(() => readLog(iframe)).toContainEqual(connect)
	}

	return { iframe, onHeight, onLayout, controlHost, startAndConnect }
}

describe('createControlHost', () => {
	afterEach(() => {
		for (const teardown of teardowns.splice(0)) teardown()
	})

	it('posts connect to the iframe with one MessagePort and the resource name when started', async () => {
		const { iframe, controlHost } = await setup()

		controlHost.start()

		await expect.poll(() => readLog(iframe)).toEqual([connect])
	})

	it('posts no connect without a robot', async () => {
		const { iframe, controlHost } = await setup({ withRobot: false })

		controlHost.start()
		markInGuest(iframe, 'after-start')

		await expect.poll(() => readLog(iframe)).toEqual([{ mark: 'after-start' }])
	})

	it('posts no connect without an iframe', async () => {
		const { iframe, controlHost } = await setup({ withIframe: false })

		controlHost.start()
		markInGuest(iframe, 'after-start')

		await expect.poll(() => readLog(iframe)).toEqual([{ mark: 'after-start' }])
	})

	it('answers the guest with readings', async () => {
		const { iframe, startAndConnect } = await setup()
		await startAndConnect()

		sendFromGuest(iframe, readingsRequest('1'))

		await expect
			.poll(() => readLog(iframe))
			.toContainEqual({ port: { type: 'response', id: '1', result: { temperature: 21.5 } } })
	})

	it('rejects a request for another resource as not-allowed', async () => {
		const { iframe, startAndConnect } = await setup()
		await startAndConnect()

		sendFromGuest(iframe, readingsRequest('2', otherResource))

		await expect
			.poll(() => readLog(iframe))
			.toContainEqual({
				port: { type: 'error', id: '2', error: expect.objectContaining({ kind: 'not-allowed' }) },
			})
	})

	it('passes a reported height through unclamped', async () => {
		const { iframe, onHeight, startAndConnect } = await setup()
		await startAndConnect()

		sendFromGuest(iframe, { type: 'size', width: 320, height: 5000 })

		await vi.waitFor(() => expect(onHeight).toHaveBeenCalledExactlyOnceWith(5000))
	})

	it('passes a stated layout to the layout callback once, bounded', async () => {
		const { iframe, onLayout, startAndConnect } = await setup()
		await startAndConnect()

		sendFromGuest(iframe, { type: 'layout', minWidth: 240, minHeight: 144, idealHeight: 100 })

		await vi.waitFor(() =>
			expect(onLayout).toHaveBeenCalledExactlyOnceWith({
				minWidth: 240,
				minHeight: 144,
				idealHeight: 144,
			})
		)
	})

	it('never calls the layout callback for a guest that states no layout, while its size arrives', async () => {
		const { iframe, onHeight, onLayout, startAndConnect } = await setup()
		await startAndConnect()

		sendFromGuest(iframe, { type: 'size', width: 320, height: 300 })

		await vi.waitFor(() => expect(onHeight).toHaveBeenCalledExactlyOnceWith(300))
		expect(onLayout).not.toHaveBeenCalled()
	})

	it('replaces the running host when started again', async () => {
		const { iframe, controlHost, startAndConnect } = await setup()
		await startAndConnect()

		controlHost.start()

		await expect.poll(() => readLog(iframe)).toEqual([connect, disconnect, connect])
	})

	it('tells the guest it was disconnected on stop', async () => {
		const { iframe, controlHost, startAndConnect } = await setup()
		await startAndConnect()

		controlHost.stop()

		await expect.poll(() => readLog(iframe)).toContainEqual(disconnect)
	})

	it('answers no request after stop', async () => {
		const { iframe, controlHost, startAndConnect } = await setup()
		await startAndConnect()
		controlHost.stop()
		await expect.poll(() => readLog(iframe)).toContainEqual(disconnect)

		sendFromGuest(iframe, readingsRequest('late'))
		await startAndConnectAgain(iframe, controlHost)
		sendFromGuest(iframe, readingsRequest('probe'))

		await expect
			.poll(() => readLog(iframe))
			.toContainEqual({ port: { type: 'response', id: 'probe', result: { temperature: 21.5 } } })

		expect(readLog(iframe)).not.toContainEqual(
			expect.objectContaining({ port: expect.objectContaining({ id: 'late' }) })
		)
	})

	it('is safe to stop when nothing is running', async () => {
		const { controlHost } = await setup()

		expect(() => {
			controlHost.stop()
			controlHost.stop()
		}).not.toThrow()
	})
})

describe('createSizeHandler', () => {
	it('passes the height of a report with no width, as a guest on SDK 0.3.0 or older sends under SDK 0.4.1', () => {
		const onHeight = vi.fn()

		createSizeHandler(onHeight)({ height: 300 })

		expect(onHeight).toHaveBeenCalledExactlyOnceWith(300)
	})

	it('passes a height of zero', () => {
		const onHeight = vi.fn()

		createSizeHandler(onHeight)({ width: 320, height: 0 })

		expect(onHeight).toHaveBeenCalledExactlyOnceWith(0)
	})

	it('clamps a negative height to zero', () => {
		const onHeight = vi.fn()

		createSizeHandler(onHeight)({ width: 320, height: -12 })

		expect(onHeight).toHaveBeenCalledExactlyOnceWith(0)
	})

	it.each([Number.NaN, Number.POSITIVE_INFINITY])('drops a height of %s', (height) => {
		const onHeight = vi.fn()

		createSizeHandler(onHeight)({ width: 320, height })

		expect(onHeight).not.toHaveBeenCalled()
	})
})
