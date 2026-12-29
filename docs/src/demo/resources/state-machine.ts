import { Struct, Timestamp } from '@bufbuild/protobuf'
import { Code, ConnectError } from '@connectrpc/connect'
import { StateMachineStatus, TransitionSource, TransitionTargetKind } from '@viamrobotics/sdk'
import type { StateMachineService } from '@viamrobotics/sdk/dist/gen/service/statemachine/v1/state_machine_connect'

import { defineDemoResource } from '../demo-resource'

interface DemoState {
	/** The child entered first, for a compound state. */
	readonly initial?: string
	/** Each event the state handles, with the dotted path of the state it leads to. */
	readonly on?: Readonly<Record<string, string>>
}

const INITIAL_STATE = 'idle'

const PATH_SEPARATOR = '.'

/**
 * An order's way through a packing station, keyed by dotted state path. `jam` and `cancel` sit on
 * the compound state, so both of its children inherit them.
 */
const STATES: Readonly<Record<string, DemoState>> = {
	idle: { on: { order: 'fulfilling' } },
	fulfilling: { initial: 'picking', on: { jam: 'jammed', cancel: 'idle' } },
	'fulfilling.picking': { on: { picked: 'fulfilling.packing' } },
	'fulfilling.packing': { on: { packed: 'done' } },
	jammed: { on: { clear: 'fulfilling', cancel: 'idle' } },
	done: { on: { order: 'fulfilling' } },
}

/** The context the machine is configured with. */
const CONFIGURED_CONTEXT = { station: 'packing-1' }

const TRIGGER_INITIAL = 'initial'
const TRIGGER_STOP = 'stop'
const TRIGGER_RESET = 'reset'

interface DemoTransition {
	readonly fromPath: string[]
	readonly toPath: string[]
	readonly trigger: string
	readonly source: TransitionSource
	readonly timestamp: Timestamp
	readonly seq: bigint
}

interface DemoJob {
	readonly jobId: string
	readonly startedAt: Timestamp
	readonly transitions: DemoTransition[]
}

/** The leaf a transition into `target` lands in: a compound state enters its initial child. */
function resolveLeaf(target: string): string[] {
	const initial = STATES[target]?.initial
	return initial === undefined
		? target.split(PATH_SEPARATOR)
		: resolveLeaf(`${target}${PATH_SEPARATOR}${initial}`)
}

/** The target of `event` from the state at `path`, or from the nearest ancestor that handles it. */
function findTarget(path: readonly string[], event: string): string | undefined {
	for (let depth = path.length; depth > 0; depth -= 1) {
		const target = STATES[path.slice(0, depth).join(PATH_SEPARATOR)]?.on?.[event]
		if (target !== undefined) {
			return target
		}
	}
	return undefined
}

function definitionStates() {
	return Object.entries(STATES).map(([key, { initial, on = {} }]) => ({
		path: key.split(PATH_SEPARATOR),
		initial,
		on: Object.fromEntries(
			Object.entries(on).map(([event, target]) => {
				const path = target.split(PATH_SEPARATOR)
				return [event, { kind: TransitionTargetKind.STATE, path, name: path.at(-1) }]
			})
		),
	}))
}

function definitionEvents(): string[] {
	return [...new Set(Object.values(STATES).flatMap(({ on = {} }) => Object.keys(on)))]
}

/**
 * The demo state machine, which walks an order through picking and packing. Its states run no
 * tasks, so only events, `Stop` and `Reset` move it, and it holds no timer.
 */
export const demoResource = defineDemoResource<typeof StateMachineService>({
	type: 'service',
	subtype: 'state_machine',
	service: 'viam.service.statemachine.v1.StateMachineService',
	create: () => {
		const jobs: DemoJob[] = []
		let path: string[] = []
		let status = StateMachineStatus.RUNNING
		let enteredAt = Timestamp.now()
		let seq = 0n

		function record(toPath: string[], trigger: string, source: TransitionSource): void {
			seq += 1n
			jobs.at(-1)?.transitions.push({
				fromPath: path,
				toPath,
				trigger,
				source,
				timestamp: Timestamp.now(),
				seq,
			})
			path = toPath
		}

		function enter(target: string, trigger: string, source: TransitionSource): void {
			status = StateMachineStatus.RUNNING
			enteredAt = Timestamp.now()
			record(resolveLeaf(target), trigger, source)
		}

		function startJob(trigger: string, source: TransitionSource): void {
			jobs.push({ jobId: `job-${jobs.length + 1}`, startedAt: Timestamp.now(), transitions: [] })
			enter(INITIAL_STATE, trigger, source)
		}

		startJob(TRIGGER_INITIAL, TransitionSource.INITIAL)

		return {
			handlers: {
				getDefinition: () => ({
					initial: INITIAL_STATE,
					states: definitionStates(),
					events: definitionEvents(),
				}),
				getState: () => ({
					path,
					status,
					context: Struct.fromJson(CONFIGURED_CONTEXT),
					enteredAt,
					jobId: jobs.at(-1)?.jobId,
					seq,
				}),
				sendEvent: ({ event, expectedSeq }) => {
					if (expectedSeq !== undefined && expectedSeq !== seq) {
						throw new ConnectError(
							`expected seq ${expectedSeq}, but the machine is at ${seq}`,
							Code.Aborted
						)
					}
					const target = findTarget(path, event)
					if (target === undefined) {
						return { handled: false, path, seq }
					}
					enter(target, event, TransitionSource.EVENT)
					return { handled: true, path, seq }
				},
				getHistory: ({ limit, jobId }) => {
					const matching = jobId === '' ? jobs : jobs.filter((job) => job.jobId === jobId)
					return { jobs: limit > 0 ? matching.slice(-limit) : matching }
				},
				stop: () => {
					if (status === StateMachineStatus.RUNNING) {
						status = StateMachineStatus.STOPPED
						record(path, TRIGGER_STOP, TransitionSource.STOP)
					}
					return {}
				},
				reset: () => {
					startJob(TRIGGER_RESET, TransitionSource.RESET)
					return {}
				},
			},
		}
	},
})
