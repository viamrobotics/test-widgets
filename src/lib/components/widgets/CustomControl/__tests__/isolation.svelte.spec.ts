import { render } from '@testing-library/svelte'
import { ResourceName, RobotClient, type Struct } from '@viamrobotics/sdk'
import { stubRobotClient } from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { prepareArtifact } from '../custom-control'
import Subject from '../CustomControl.svelte'

const resource = 'my-sensor'

const unreachable = 'http://localhost:1/'

const teardowns: (() => void)[] = []

const widgetReports: unknown[] = []

const bridgeSend = `
			let resolvePort
			const portReady = new Promise((resolve) => {
				resolvePort = resolve
			})
			window.addEventListener('message', (event) => {
				if (event.data?.type === 'connect') resolvePort(event.ports[0])
			})
			parent.postMessage({ protocol: 'viam-post-message', version: 1, type: 'ready' }, '*')
			const send = async (report) => {
				const port = await portReady
				port.postMessage({
					type: 'request',
					id: 'report',
					resource: '${resource}',
					method: 'getReadings',
					args: [report],
				})
			}`

interface Report {
	fetch: string
	image: string
	location: string
	violations: string[]
}

type FrameMessage = { frame: string } & ({ type: 'report'; report: Report } | { type: 'unloaded' })

function violationCollector(awaited: string[]) {
	return `
			const violations = []
			const violated = new Promise((resolve) => {
				const awaited = ${JSON.stringify(awaited)}
				document.addEventListener('securitypolicyviolation', (event) => {
					violations.push(event.effectiveDirective)
					if (awaited.every((directive) => violations.includes(directive))) resolve()
				})
			})`
}

function probeGuest(sendDefinition: string, awaited: string[]) {
	return `<!doctype html>
<html>
	<body>
		<form id="form" action="${unreachable}" method="post"></form>
		<script>
			${violationCollector(awaited)}
			${sendDefinition}

			const fetched = fetch('${unreachable}').then(
				() => 'allowed',
				(error) => error.name
			)
			const imaged = new Promise((resolve) => {
				const image = new Image()
				image.onload = () => resolve('loaded')
				image.onerror = () => resolve('error')
				image.src = '${unreachable}x'
			})
			document.getElementById('form').requestSubmit()

			Promise.all([fetched, imaged, violated]).then(([fetch, image]) => {
				send({ fetch, image, location: location.href, violations })
			})
		</script>
	</body>
</html>`
}

function directiveProbeGuest(sendDefinition: string, awaited: string[]) {
	return `<!doctype html>
<html>
	<body>
		<script>
			${violationCollector(awaited)}
			${sendDefinition}

			const popupOpened = window.open('about:blank') !== null

			const nested = document.createElement('iframe')
			nested.src = '${unreachable}frame'
			document.body.append(nested)

			const audio = document.createElement('audio')
			audio.src = '${unreachable}sound.mp3'
			audio.load()

			new FontFace('probe', 'url(${unreachable}font.woff2)').load().catch(() => {})

			const base = document.createElement('base')
			base.href = '${unreachable}'
			document.head.append(base)

			violated.then(() => {
				send({ violations, popupOpened })
			})
		</script>
	</body>
</html>`
}

function messageSend(frame: string) {
	return `
			window.addEventListener('pagehide', () => {
				parent.postMessage({ frame: '${frame}', type: 'unloaded' }, '*')
			})
			const send = (report) => parent.postMessage({ frame: '${frame}', type: 'report', report }, '*')`
}

function createFakeRobot(reports: unknown[]) {
	return Object.assign(new RobotClient(), {
		createServiceClient: () => ({
			getReadings: ({ extra }: { extra?: Struct }) => {
				reports.push(extra?.toJson())
				return { readings: {} }
			},
		}),
		resourceNames: () =>
			Promise.resolve([
				new ResourceName({
					namespace: 'rdk',
					type: 'component',
					subtype: 'sensor',
					name: resource,
				}),
			]),
	})
}

function mountBareFrame(guest: string, sandbox: string, frame: string) {
	const messages: FrameMessage[] = []
	const iframe = document.createElement('iframe')
	function onMessage(event: MessageEvent<FrameMessage>) {
		if (event.data.frame === frame) messages.push(event.data)
	}

	window.addEventListener('message', onMessage)
	teardowns.push(() => {
		window.removeEventListener('message', onMessage)
		iframe.remove()
	})

	iframe.setAttribute('sandbox', sandbox)
	iframe.srcdoc = guest
	document.body.append(iframe)
	return messages
}

function reportsIn(messages: FrameMessage[]) {
	return messages.flatMap((message) => (message.type === 'report' ? [message.report] : []))
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('custom control isolation', () => {
	afterEach(() => {
		for (const teardown of teardowns.splice(0)) teardown()
	})

	describe('in the widget', () => {
		beforeEach(() => {
			widgetReports.length = 0
			stubRobotClient(createFakeRobot(widgetReports))
		})

		it('blocks fetch and image loads and keeps the frame where it was', async () => {
			render(Subject, {
				partID: 'part-id',
				resourceName: resource,
				html: probeGuest(bridgeSend, ['connect-src', 'img-src']),
			})

			await expect.poll(() => widgetReports).toHaveLength(1)

			expect(
				widgetReports[0],
				'without the policy the fetch and image still fail on the refused connection, so only the securitypolicyviolation events change: violations would read []'
			).toEqual({
				fetch: 'TypeError',
				image: 'error',
				location: 'about:srcdoc',
				violations: expect.arrayContaining(['connect-src', 'img-src']),
			})
		})

		it('blocks nested frames, media, fonts, and a base element, and opens no popup', async () => {
			render(Subject, {
				partID: 'part-id',
				resourceName: resource,
				html: directiveProbeGuest(bridgeSend, ['frame-src', 'media-src', 'font-src', 'base-uri']),
			})

			await expect.poll(() => widgetReports).toHaveLength(1)

			expect(
				widgetReports[0],
				'the sandbox has no allow-popups, so window.open returns null in the guest'
			).toEqual({
				violations: expect.arrayContaining(['frame-src', 'media-src', 'font-src', 'base-uri']),
				popupOpened: false,
			})
		})
	})

	describe('in a frame that allows forms, so only the policy stands in the way', () => {
		it('blocks fetch, image loads, and form submission', async () => {
			const messages = mountBareFrame(
				prepareArtifact(
					probeGuest(messageSend('prepared'), ['connect-src', 'img-src', 'form-action'])
				),
				'allow-scripts allow-forms',
				'prepared'
			)

			await expect.poll(() => reportsIn(messages)).toHaveLength(1)

			expect(
				reportsIn(messages)[0],
				'without the policy violations would read [] and the submit would navigate the frame away, so no location would be reported'
			).toEqual({
				fetch: 'TypeError',
				image: 'error',
				location: 'about:srcdoc',
				violations: expect.arrayContaining(['connect-src', 'img-src', 'form-action']),
			})

			expect(messages.map(({ type }) => type)).not.toContain('unloaded')
		})
	})
})
