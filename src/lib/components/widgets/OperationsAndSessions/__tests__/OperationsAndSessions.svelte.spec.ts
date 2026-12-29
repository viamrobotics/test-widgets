import { screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { robotApi, RobotClient } from '@viamrobotics/sdk'
import {
	mutationCall,
	queryRequest,
	stageRobotQuery,
	stubRobotClient,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../OperationsAndSessions.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

class SessionRobotClient extends RobotClient {
	readonly #sessionId: string

	constructor(sessionId: string) {
		super()
		this.#sessionId = sessionId
	}

	override get sessionId() {
		return this.#sessionId
	}
}

const WIDE_PX = 800

function operation(id: string, method: string) {
	return new robotApi.Operation({
		id,
		method,
		sessionId: `session-${id}`,
		started: { seconds: 1000n, nanos: 0 },
	})
}

function session(id: string) {
	return new robotApi.Session({
		id,
		peerConnectionInfo: {
			type: robotApi.PeerConnectionType.GRPC,
			remoteAddress: `remote-${id}`,
			localAddress: `local-${id}`,
		},
	})
}

function renderSubject(width?: number) {
	return renderInPane<{ partID: string }>(Subject, { width, props: { partID: 'part-id' } })
}

describe('OperationsAndSessions', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('shows no errors when nothing failed', async () => {
		await renderSubject()

		expect(
			screen.getByRole('button', { name: 'Operations and sessions: No errors' })
		).toBeInTheDocument()
	})

	it('reports a failed operations query in the heading indicator', async () => {
		stageRobotQuery('getOperations', { error: new Error('operations unavailable') })

		await renderSubject()

		expect(
			screen.getByRole('button', { name: 'Operations and sessions: 1 error, show details' })
		).toBeInTheDocument()

		expect(screen.queryByRole('button', { name: 'Copy error' })).not.toBeInTheDocument()
	})

	it('collects the query and cancel errors in one indicator', async () => {
		stageRobotQuery('getOperations', {
			data: [operation('op-1', 'method1')],
			error: new Error('operations unavailable'),
		})

		stageRobotQuery('getSessions', { error: new Error('sessions unavailable') })
		await renderSubject()

		await userEvent.click(await screen.findByRole('button', { name: 'Kill method1' }))
		await mutationCall('cancelOperation').reject(new Error('cancel refused'))

		expect(
			screen.getByRole('button', { name: 'Operations and sessions: 3 errors, show details' })
		).toBeInTheDocument()
	})

	it('polls the operations and sessions reads while running', async () => {
		await renderSubject()

		expect(queryRequest('getOperations').options.refetchInterval).toBeGreaterThan(0)
		expect(queryRequest('getSessions').options.refetchInterval).toBeGreaterThan(0)
	})

	it('stops polling the operations and sessions reads on Pause', async () => {
		await renderSubject()

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(queryRequest('getOperations').options.refetchInterval).toBe(false)
		expect(queryRequest('getSessions').options.refetchInterval).toBe(false)
	})

	it('draws the operations and sessions tables from @2xl', async () => {
		stageRobotQuery('getOperations', { data: [operation('op-1', 'method1')] })
		stageRobotQuery('getSessions', { data: [session('1')] })

		await renderSubject(WIDE_PX)

		expect(screen.getAllByRole('table')).toHaveLength(2)
		expect(screen.getByRole('columnheader', { name: 'Elapsed time' })).toBeInTheDocument()
		expect(screen.getByRole('columnheader', { name: 'Remote address' })).toBeInTheDocument()
	})

	it('marks the session of its own robot client as Ours', async () => {
		stageRobotQuery('getOperations', { data: [] })
		stageRobotQuery('getSessions', { data: [session('1'), session('2')] })
		stubRobotClient(new SessionRobotClient('2'))

		await renderSubject()

		const ours = screen.getAllByRole('listitem').filter((item) => item.textContent.includes('Ours'))
		expect(ours).toHaveLength(1)
		expect(ours[0]).toMatchTextContent('remote-2')
	})

	it('marks no session as Ours before the robot client has a session', async () => {
		stageRobotQuery('getOperations', { data: [] })
		stageRobotQuery('getSessions', { data: [session('1'), session('2')] })

		await renderSubject()

		expect(screen.getAllByRole('listitem')).toHaveLength(2)
		expect(screen.queryByText('Ours')).not.toBeInTheDocument()
	})

	it('shows one loading bar while the operations and sessions load', async () => {
		await renderSubject()

		expect(await screen.findAllByRole('progressbar')).toHaveLength(1)
	})

	it('names the section after its heading', async () => {
		await renderSubject()

		expect(screen.getByRole('region', { name: 'Operations and sessions' })).toBeInTheDocument()
	})

	it('keeps the root and the pane within 320 px', async () => {
		stageRobotQuery('getOperations', {
			data: [
				operation(
					'an-operation-id-that-is-far-too-long-to-fit-in-a-pane',
					'viam.component.arm.v1.ArmService/MoveThroughJointPositions'
				),
			],
		})

		stageRobotQuery('getSessions', {
			data: [session('a-session-id-that-is-far-too-long-to-fit-in-a-pane')],
		})

		const { pane, root } = await renderSubject()
		await screen.findByRole('list', { name: 'Operations' })

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
