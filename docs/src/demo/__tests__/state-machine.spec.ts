import { Code } from '@connectrpc/connect'
import {
	StateMachineClient,
	StateMachineStatus,
	TransitionSource,
	TransitionTargetKind,
} from '@viamrobotics/sdk'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { demoResourceName } from '../demo-identity'
import { createDemoMachine, type DemoMachine } from '../demo-machine'

const PICKING = ['fulfilling', 'picking']
const PACKING = ['fulfilling', 'packing']
const UNKNOWN_EVENT = 'teleport'

describe('demo state machine', () => {
	let machine: DemoMachine | undefined

	beforeEach(() => {
		vi.useFakeTimers()
	})

	afterEach(() => {
		machine?.dispose()
		machine = undefined
		vi.useRealTimers()
	})

	function demoStateMachine() {
		machine = createDemoMachine()
		return new StateMachineClient(machine.client, demoResourceName('state-machine'))
	}

	async function transitionsOfLastJob(stateMachine: StateMachineClient) {
		const jobs = await stateMachine.getHistory()
		return jobs.at(-1)?.transitions ?? []
	}

	it('starts idle and running with its initial entry in the history', async () => {
		const stateMachine = demoStateMachine()

		const state = await stateMachine.getState()

		expect(state.path).toEqual(['idle'])
		expect(state.status).toBe(StateMachineStatus.RUNNING)
		await expect(transitionsOfLastJob(stateMachine)).resolves.toMatchObject([
			{ fromPath: [], toPath: ['idle'], source: TransitionSource.INITIAL, seq: state.seq },
		])
		expect(vi.getTimerCount()).toBe(0)
	})

	it('moves on a legal event into the initial child and records it', async () => {
		const stateMachine = demoStateMachine()
		const before = await stateMachine.getState()

		const result = await stateMachine.sendEvent('order', { expectedSeq: before.seq })

		expect(result).toMatchObject({ handled: true, path: PICKING, seq: before.seq + 1n })
		await expect(stateMachine.getState()).resolves.toMatchObject({ path: PICKING })
		const transitions = await transitionsOfLastJob(stateMachine)
		expect(transitions.at(-1)).toMatchObject({
			fromPath: ['idle'],
			toPath: PICKING,
			trigger: 'order',
			source: TransitionSource.EVENT,
			seq: result.seq,
		})
	})

	it('changes nothing on an event no active state handles', async () => {
		const stateMachine = demoStateMachine()
		const before = await stateMachine.getState()

		const result = await stateMachine.sendEvent(UNKNOWN_EVENT)

		expect(result).toMatchObject({ handled: false, path: ['idle'], seq: before.seq })
		await expect(transitionsOfLastJob(stateMachine)).resolves.toHaveLength(1)
	})

	it('refuses a stale expected seq and changes nothing', async () => {
		const stateMachine = demoStateMachine()
		const before = await stateMachine.getState()
		await stateMachine.sendEvent('order')

		await expect(
			stateMachine.sendEvent('picked', { expectedSeq: before.seq })
		).rejects.toMatchObject({ code: Code.Aborted })

		await expect(stateMachine.getState()).resolves.toMatchObject({ path: PICKING })
	})

	it('lets a nested state inherit the event of its parent', async () => {
		const stateMachine = demoStateMachine()
		await stateMachine.sendEvent('order')
		await stateMachine.sendEvent('picked')
		await expect(stateMachine.getState()).resolves.toMatchObject({ path: PACKING })

		await expect(stateMachine.sendEvent('jam')).resolves.toMatchObject({
			handled: true,
			path: ['jammed'],
		})
		await expect(stateMachine.sendEvent('clear')).resolves.toMatchObject({ path: PICKING })
	})

	it('holds its state on Stop until an event with a transition out', async () => {
		const stateMachine = demoStateMachine()
		await stateMachine.sendEvent('order')

		await stateMachine.stop()
		const stopped = await stateMachine.getState()
		await stateMachine.stop()
		await stateMachine.sendEvent(UNKNOWN_EVENT)

		expect(stopped).toMatchObject({ path: PICKING, status: StateMachineStatus.STOPPED })
		await expect(stateMachine.getState()).resolves.toMatchObject({
			status: StateMachineStatus.STOPPED,
			seq: stopped.seq,
		})
		const transitions = await transitionsOfLastJob(stateMachine)
		expect(transitions.at(-1)).toMatchObject({
			fromPath: PICKING,
			toPath: PICKING,
			trigger: 'stop',
			source: TransitionSource.STOP,
		})

		await stateMachine.sendEvent('picked')
		await expect(stateMachine.getState()).resolves.toMatchObject({
			path: PACKING,
			status: StateMachineStatus.RUNNING,
		})
	})

	it('re-enters the initial state as a new job on Reset', async () => {
		const stateMachine = demoStateMachine()
		await stateMachine.sendEvent('order')
		await stateMachine.stop()
		const before = await stateMachine.getState()

		await stateMachine.reset()

		const after = await stateMachine.getState()
		expect(after).toMatchObject({
			path: ['idle'],
			status: StateMachineStatus.RUNNING,
			seq: before.seq + 1n,
		})
		expect(after.jobId).not.toBe(before.jobId)
		await expect(transitionsOfLastJob(stateMachine)).resolves.toMatchObject([
			{ fromPath: PICKING, toPath: ['idle'], source: TransitionSource.RESET },
		])
	})

	it('keeps the most recent jobs within the history limit and filters by job id', async () => {
		const stateMachine = demoStateMachine()
		await stateMachine.reset()
		await stateMachine.reset()
		const allJobs = await stateMachine.getHistory()
		const jobIds = allJobs.map((job) => job.jobId)

		const limited = await stateMachine.getHistory({ limit: 2 })
		const single = await stateMachine.getHistory({ jobId: jobIds[0] })

		expect(jobIds).toHaveLength(3)
		expect(limited.map((job) => job.jobId)).toEqual(jobIds.slice(1))
		expect(single.map((job) => job.jobId)).toEqual([jobIds[0]])
	})

	it('defines only targets, children and events that exist', async () => {
		const stateMachine = demoStateMachine()

		const definition = await stateMachine.getDefinition()

		const paths = new Set(definition.states.map((state) => state.path.join('.')))
		const targets = definition.states.flatMap((state) => Object.values(state.on))
		const children = definition.states
			.filter((state) => state.initial !== '')
			.map((state) => [...state.path, state.initial].join('.'))
		const handled = definition.states.flatMap((state) => Object.keys(state.on))

		expect(paths).toContain(definition.initial)
		expect(targets.length).toBeGreaterThan(0)
		for (const target of targets) {
			expect(target?.kind).toBe(TransitionTargetKind.STATE)
			expect(paths).toContain(target?.path.join('.'))
		}
		expect(children.length).toBeGreaterThan(0)
		for (const child of children) {
			expect(paths).toContain(child)
		}
		expect([...definition.events].sort()).toEqual([...new Set(handled)].sort())
	})
})
