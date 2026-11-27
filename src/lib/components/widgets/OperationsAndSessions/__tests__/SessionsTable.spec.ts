import type { ComponentProps } from 'svelte'

import { screen } from '@testing-library/svelte'
import { robotApi } from '@viamrobotics/sdk'
import { describe, expect, it } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Subject from '../SessionsTable.svelte'

const NARROW_PX = 320
const WIDE_PX = 672

describe('SessionsTable', () => {
	const createMockSession = (
		id: string,
		type: robotApi.PeerConnectionType,
		remoteAddress: string,
		localAddress: string
	): robotApi.Session =>
		new robotApi.Session({
			id,
			peerConnectionInfo: {
				type,
				remoteAddress,
				localAddress,
			},
		})

	const renderSubject = (props: Partial<ComponentProps<typeof Subject>>, width: number = WIDE_PX) =>
		renderInPane<ComponentProps<typeof Subject>>(Subject, {
			width,
			props: { sessions: [], ourSessionId: undefined, ...props },
		})

	it('displays a message when no sessions are available', async () => {
		await renderSubject({})

		expect(screen.getByText('No sessions currently available')).toBeInTheDocument()
	})

	it('keeps list semantics on the narrow list', async () => {
		await renderSubject(
			{
				sessions: [createMockSession('1', robotApi.PeerConnectionType.GRPC, 'remote1', 'local1')],
			},
			NARROW_PX
		)

		expect(screen.getByRole('list', { name: 'Sessions' })).toHaveAttribute('role', 'list')
	})

	it('draws the id, type, remote address and local address of a session in that column order', async () => {
		await renderSubject({
			sessions: [
				createMockSession('test-id', robotApi.PeerConnectionType.GRPC, 'test-remote', 'test-local'),
			],
		})

		const cells = screen.getAllByRole('cell')
		expect(cells[0]).toMatchTextContent('test-id')
		expect(cells[1]).toMatchTextContent('gRPC')
		expect(cells[2]).toMatchTextContent('test-remote')
		expect(cells[3]).toMatchTextContent('test-local')
	})

	it.each([
		['gRPC', robotApi.PeerConnectionType.GRPC],
		['WebRTC', robotApi.PeerConnectionType.WEBRTC],
		['Unknown', robotApi.PeerConnectionType.UNSPECIFIED],
	])('reads a %s connection type in the type column', async (word, type) => {
		await renderSubject({ sessions: [createMockSession('1', type, 'remote1', 'local1')] })

		expect(screen.getAllByRole('cell')[1]).toMatchTextContent(word)
	})

	it('draws each session as a row below @2xl, with no table', async () => {
		await renderSubject(
			{
				sessions: [
					createMockSession('1', robotApi.PeerConnectionType.GRPC, 'remote1', 'local1'),
					createMockSession('2', robotApi.PeerConnectionType.WEBRTC, 'remote2', 'local2'),
				],
			},
			NARROW_PX
		)

		expect(screen.queryByRole('table')).not.toBeInTheDocument()
		const items = screen.getAllByRole('listitem')
		expect(items).toHaveLength(2)
		expect(items[1]).toMatchTextContent('WebRTC')
		expect(items[1]).toMatchTextContent('remote2')
		expect(items[1]).toMatchTextContent('local2')
	})

	it('sorts the narrow list by id', async () => {
		await renderSubject(
			{
				sessions: [
					createMockSession('2', robotApi.PeerConnectionType.GRPC, 'remote2', 'local2'),
					createMockSession('1', robotApi.PeerConnectionType.WEBRTC, 'remote1', 'local1'),
					createMockSession('3', robotApi.PeerConnectionType.UNSPECIFIED, 'remote3', 'local3'),
				],
			},
			NARROW_PX
		)

		const items = screen.getAllByRole('listitem')
		expect(items[0]).toMatchTextContent('remote1')
		expect(items[1]).toMatchTextContent('remote2')
		expect(items[2]).toMatchTextContent('remote3')
	})

	it.each([
		['row', WIDE_PX],
		['listitem', NARROW_PX],
	])('badges only our session as Ours in a %s', async (role, width) => {
		await renderSubject(
			{
				sessions: [
					createMockSession('1', robotApi.PeerConnectionType.GRPC, 'remote1', 'local1'),
					createMockSession('2', robotApi.PeerConnectionType.WEBRTC, 'remote2', 'local2'),
				],
				ourSessionId: '2',
			},
			width
		)

		const ours = screen.getAllByRole(role).filter((entry) => entry.textContent.includes('Ours'))
		expect(ours).toHaveLength(1)
		expect(ours[0]).toMatchTextContent('remote2')
	})

	it('keeps the narrow rows within 320 px', async () => {
		const { pane, root } = await renderSubject(
			{
				sessions: [
					createMockSession(
						'a-session-id-that-is-far-too-long-to-fit-in-a-pane',
						robotApi.PeerConnectionType.GRPC,
						'a-remote-address-that-is-far-too-long-to-fit-in-a-pane:443',
						'a-local-address-that-is-far-too-long-to-fit-in-a-pane:443'
					),
				],
			},
			NARROW_PX
		)
		await screen.findByRole('list', { name: 'Sessions' })

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})

	it('has no sideways scroll at 672 px', async () => {
		const { pane, root } = await renderSubject({
			sessions: [
				createMockSession(
					'a-session-id-that-is-far-too-long-to-fit-in-a-pane',
					robotApi.PeerConnectionType.GRPC,
					'a-remote-address-that-is-far-too-long-to-fit-in-a-pane:443',
					'a-local-address-that-is-far-too-long-to-fit-in-a-pane:443'
				),
			],
		})
		await screen.findByRole('table')

		expect(
			root.scrollWidth,
			'widget root at 672 px, the 42 rem @2xl breakpoint'
		).toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane at 672 px, the 42 rem @2xl breakpoint').toBeLessThanOrEqual(
			pane.clientWidth
		)
	})

	it('sorts sessions by id', async () => {
		await renderSubject({
			sessions: [
				createMockSession('2', robotApi.PeerConnectionType.GRPC, 'remote2', 'local2'),
				createMockSession('1', robotApi.PeerConnectionType.WEBRTC, 'remote1', 'local1'),
				createMockSession('3', robotApi.PeerConnectionType.GRPC, 'remote3', 'local3'),
			],
		})

		const rows = screen.getAllByRole('row').slice(1)
		expect(rows).toHaveLength(3)
		expect(rows[0]).toMatchTextContent('remote1')
		expect(rows[1]).toMatchTextContent('remote2')
		expect(rows[2]).toMatchTextContent('remote3')
	})
})
