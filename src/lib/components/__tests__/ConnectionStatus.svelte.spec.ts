import { render, screen } from '@testing-library/svelte'
import { MachineConnectionEvent } from '@viamrobotics/sdk'
import { stageConnectionStatus } from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { createRawSnippet, tick } from 'svelte'
import { describe, expect, it, vi } from 'vitest'

import Subject from './__fixtures__/ConnectionStatus.spec.svelte'
import ErrorSubject from './__fixtures__/ConnectionStatusError.spec.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const override = (text: string) => createRawSnippet(() => ({ render: () => `<div>${text}</div>` }))

describe('<ConnectionStatus>', () => {
	it('Shows the offline section when a machine is offline', () => {
		stageConnectionStatus(MachineConnectionEvent.DISCONNECTED)
		render(Subject, { props: { partID: 'abc' } })

		expect(screen.getByText(/this machine is offline/iu)).toBeInTheDocument()
	})

	it('Shows the connecting section when a machine is connecting', () => {
		stageConnectionStatus(MachineConnectionEvent.CONNECTING)
		render(Subject, { props: { partID: 'abc' } })

		expect(screen.getByText(/connecting/iu)).toBeInTheDocument()
		expect(screen.getByRole('progressbar', { name: 'Connection status' })).toBeInTheDocument()
	})

	it.each([
		['dialing', MachineConnectionEvent.DIALING],
		['reconnecting', MachineConnectionEvent.RECONNECTING],
		['disconnecting', MachineConnectionEvent.DISCONNECTING],
	])('Shows the loader with the %s status', (status, event) => {
		stageConnectionStatus(event)
		render(Subject, { props: { partID: 'abc' } })

		expect(screen.getByRole('progressbar', { name: 'Connection status' })).toBeInTheDocument()
		expect(screen.getByRole('status')).toHaveTextContent(`${status}...`)
	})

	it('Shows the connected section when a machine is connected', () => {
		stageConnectionStatus(MachineConnectionEvent.CONNECTED)
		render(Subject, { props: { partID: 'abc' } })

		expect(screen.getByText(/connected/iu)).toBeInTheDocument()
	})

	it('Shows the failure section when reconnection fails', () => {
		stageConnectionStatus(MachineConnectionEvent.RECONNECTION_FAILED)
		render(Subject, { props: { partID: 'abc' } })

		expect(screen.getByRole('status')).toHaveTextContent('Could not connect to the machine.')
	})

	it.each([
		['connecting', MachineConnectionEvent.CONNECTING],
		['disconnected', MachineConnectionEvent.DISCONNECTED],
		['reconnectionFailed', MachineConnectionEvent.RECONNECTION_FAILED],
	])('Shows the caller-supplied %s snippet in place of the default', (name, event) => {
		stageConnectionStatus(event)
		render(Subject, {
			props: { partID: 'abc', [name]: override(`custom ${name}`) },
		})

		expect(screen.getByText(`custom ${name}`)).toBeInTheDocument()
		expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
		expect(
			screen.queryByText(/this machine is offline|could not connect/iu)
		).not.toBeInTheDocument()
	})

	it('keeps one status region while the machine is connected', () => {
		stageConnectionStatus(MachineConnectionEvent.CONNECTED)
		render(Subject, { props: { partID: 'abc' } })

		expect(screen.getByRole('status')).toBeEmptyDOMElement()
	})

	it('fills the same status region with the failure text when the connection drops', async () => {
		stageConnectionStatus(MachineConnectionEvent.CONNECTED)
		render(Subject, { props: { partID: 'abc' } })
		const region = screen.getByRole('status')

		stageConnectionStatus(MachineConnectionEvent.RECONNECTION_FAILED)
		await tick()

		expect(region).toHaveTextContent('Could not connect to the machine.')
		expect(screen.getByRole('status'), 'the status region is the same node').toBe(region)
	})

	it('Shows the offline section before the first status arrives', () => {
		stageConnectionStatus(undefined)
		render(Subject, { props: { partID: 'abc' } })

		expect(screen.getByText(/this machine is offline/iu)).toBeInTheDocument()
	})

	it('drops a caught error when the connection status changes', async () => {
		stageConnectionStatus(MachineConnectionEvent.CONNECTED)
		render(ErrorSubject)
		expect(screen.getByText(/something went wrong/iu)).toBeInTheDocument()

		stageConnectionStatus(MachineConnectionEvent.DISCONNECTED)
		await tick()

		expect(screen.getByText(/this machine is offline/iu)).toBeInTheDocument()
		expect(screen.queryByText(/something went wrong/iu)).not.toBeInTheDocument()
	})

	it('catches an error thrown outside any section as a last resort', () => {
		stageConnectionStatus(MachineConnectionEvent.CONNECTED)
		render(ErrorSubject)

		expect(screen.getByText(/something went wrong/iu)).toBeInTheDocument()
	})
})
