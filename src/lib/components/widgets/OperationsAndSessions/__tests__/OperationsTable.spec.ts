import type { ComponentProps } from 'svelte'

import { fireEvent, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { robotApi } from '@viamrobotics/sdk'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Subject from '../OperationsTable.svelte'

const NARROW_PX = 320
const WIDE_PX = 672
const NOW_SECONDS = 100

describe('OperationsTable', () => {
	let user: ReturnType<typeof userEvent.setup>
	let cancelOperation: (id: string) => void

	beforeEach(() => {
		vi.useFakeTimers({ toFake: ['Date'] })
		vi.setSystemTime(NOW_SECONDS * 1000)
		user = userEvent.setup()
		cancelOperation = vi.fn()
	})

	afterEach(() => {
		vi.useRealTimers()
	})

	const createMockOperation = (
		id: string,
		method: string,
		elapsedSeconds: number
	): robotApi.Operation =>
		new robotApi.Operation({
			id,
			sessionId: `session-${id}`,
			method,
			started: { seconds: BigInt(NOW_SECONDS - elapsedSeconds), nanos: 0 },
		})

	const renderSubject = (props: Partial<ComponentProps<typeof Subject>>, width: number = WIDE_PX) =>
		renderInPane<ComponentProps<typeof Subject>>(Subject, {
			width,
			props: { operations: [], cancelOperation, ...props },
		})

	it('displays a message when no operations are available', async () => {
		await renderSubject({})

		expect(screen.getByText('No operations currently available')).toBeInTheDocument()
	})

	it('names the kill column header Actions from @2xl', async () => {
		await renderSubject({ operations: [createMockOperation('1', 'method1', 5)] })

		expect(screen.getByRole('columnheader', { name: 'Actions' })).toBeInTheDocument()
	})

	it('lists the operations in a named list instead of a table below @2xl', async () => {
		await renderSubject(
			{ operations: [createMockOperation('test-id', 'test-method', 5)] },
			NARROW_PX
		)

		expect(screen.queryByRole('table')).not.toBeInTheDocument()
		expect(
			within(screen.getByRole('list', { name: 'Operations' })).getAllByRole('listitem')
		).toHaveLength(1)
	})

	it('draws the method, session, id and elapsed time of an operation in its narrow row', async () => {
		await renderSubject(
			{ operations: [createMockOperation('test-id', 'test-method', 5)] },
			NARROW_PX
		)

		const item = screen.getByRole('listitem')
		expect(item).toMatchTextContent('test-method')
		expect(item).toMatchTextContent('Session session-test-id')
		expect(item).toMatchTextContent('Operation test-id')
		expect(within(item).getByRole('group', { name: 'Elapsed time' })).toMatchTextContent('5000 ms')
	})

	it('draws 0 ms for an operation with no start time', async () => {
		const unstarted = new robotApi.Operation({ id: 'op-1', method: 'method1', sessionId: 's' })

		await renderSubject({ operations: [unstarted] }, NARROW_PX)

		expect(screen.getByRole('group', { name: 'Elapsed time' })).toMatchTextContent('0 ms')
	})

	it('sorts the narrow list by elapsed time, longest first', async () => {
		await renderSubject(
			{
				operations: [
					createMockOperation('op-1', 'method1', 10),
					createMockOperation('op-2', 'method2', 30),
					createMockOperation('op-3', 'method3', 20),
				],
			},
			NARROW_PX
		)

		const items = screen.getAllByRole('listitem')
		expect(items).toHaveLength(3)
		expect(items[0]).toMatchTextContent('Operation op-2')
		expect(items[1]).toMatchTextContent('Operation op-3')
		expect(items[2]).toMatchTextContent('Operation op-1')
	})

	it('keeps the narrow rows within 320 px', async () => {
		const { pane, root } = await renderSubject(
			{
				operations: [
					createMockOperation(
						'an-operation-id-that-is-far-too-long-to-fit-in-a-pane',
						'viam.component.arm.v1.ArmService/MoveThroughJointPositions',
						5
					),
				],
			},
			NARROW_PX
		)
		await screen.findByRole('list', { name: 'Operations' })

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})

	it('has no sideways scroll at 672 px', async () => {
		const { pane, root } = await renderSubject({
			operations: [
				createMockOperation(
					'an-operation-id-that-is-far-too-long-to-fit-in-a-pane',
					'viam.component.arm.v1.ArmService/MoveThroughJointPositions',
					5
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

	it('draws the id, session, method and elapsed time of an operation in that column order', async () => {
		await renderSubject({ operations: [createMockOperation('test-id', 'test-method', 5)] })

		const cells = screen.getAllByRole('cell')
		expect(cells[0]).toMatchTextContent('test-id')
		expect(cells[1]).toMatchTextContent('session-test-id')
		expect(cells[2]).toMatchTextContent('test-method')
		expect(cells[3]).toMatchTextContent('5000 ms')
	})

	it('calls cancelOperation when Kill button is clicked', async () => {
		await renderSubject({ operations: [createMockOperation('test-id', 'test-method', 5)] })

		await user.click(screen.getByRole('button', { name: 'Kill test-method' }))

		expect(cancelOperation).toHaveBeenCalledWith('test-id')
	})

	it.each([
		['wide', WIDE_PX],
		['narrow', NARROW_PX],
	])('names each Kill button for its operation when %s', async (_label, width) => {
		await renderSubject(
			{
				operations: [
					createMockOperation('op-1', 'method1', 10),
					createMockOperation('op-2', 'method2', 20),
				],
			},
			width
		)

		expect(screen.getByRole('button', { name: 'Kill method1' })).toHaveTextContent('Kill')
		expect(screen.getByRole('button', { name: 'Kill method2' })).toHaveTextContent('Kill')
	})

	it('explains the Kill button in its tooltip', async () => {
		await renderSubject({ operations: [createMockOperation('test-id', 'test-method', 5)] })

		await fireEvent.focusIn(screen.getByRole('button', { name: 'Kill test-method' }))

		expect(screen.getByText('Request cancellation of the operation.')).toBeInTheDocument()
	})

	it("holds back the pending operation's Kill with the reason", async () => {
		await renderSubject({
			operations: [
				createMockOperation('op-1', 'method1', 10),
				createMockOperation('op-2', 'method2', 20),
			],
			pendingOperationId: 'op-1',
		})

		const pending = screen.getByRole('button', { name: 'Kill method1' })
		expect(pending).toBeDisabled()
		expect(pending).not.toHaveAttribute('disabled')
		expect(pending).not.toHaveAttribute('aria-busy')
		expect(pending).toHaveAccessibleDescription('Wait for this kill to finish.')
		expect(screen.getByRole('button', { name: 'Kill method2' })).not.toBeDisabled()
	})

	it('cancels another operation while one is pending', async () => {
		await renderSubject({
			operations: [
				createMockOperation('op-1', 'method1', 10),
				createMockOperation('op-2', 'method2', 20),
			],
			pendingOperationId: 'op-1',
		})

		await user.click(screen.getByRole('button', { name: 'Kill method2' }))

		expect(cancelOperation).toHaveBeenCalledExactlyOnceWith('op-2')
	})

	it('does not cancel the pending operation again', async () => {
		await renderSubject({
			operations: [createMockOperation('op-1', 'method1', 10)],
			pendingOperationId: 'op-1',
		})

		await user.click(screen.getByRole('button', { name: 'Kill method1' }))

		expect(cancelOperation).not.toHaveBeenCalled()
	})

	it('sorts operations by elapsed time in descending order', async () => {
		await renderSubject({
			operations: [
				createMockOperation('op-1', 'method1', 10),
				createMockOperation('op-2', 'method2', 30),
				createMockOperation('op-3', 'method3', 20),
			],
		})

		const rows = screen.getAllByRole('row').slice(1)
		expect(rows).toHaveLength(3)
		expect(rows[0]).toMatchTextContent('op-2')
		expect(rows[1]).toMatchTextContent('op-3')
		expect(rows[2]).toMatchTextContent('op-1')
	})
})
