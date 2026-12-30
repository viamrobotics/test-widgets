import { Struct, Timestamp } from '@bufbuild/protobuf'
import { Code, ConnectError } from '@connectrpc/connect'
import { TaskPhase } from '@viamrobotics/sdk'
import type { TaskService } from '@viamrobotics/sdk/dist/gen/service/task/v1/task_connect'

import { defineDemoResource } from '../demo-resource'

/** What one run does, in order. */
const STEP_NAMES: readonly string[] = [
	'Moving to the station',
	'Gripping the part',
	'Placing the part',
	'Returning home',
]

const TICKS_PER_STEP = 12
const TICKS_PER_RUN = STEP_NAMES.length * TICKS_PER_STEP

/** How often the run timer advances, in milliseconds. */
const TICK_PERIOD_MS = 100

/** The input key that names the part a run handles. */
const PART_INPUT_KEY = 'part'
const DEFAULT_PART = 'bracket'

const OUTCOME_DONE = 'done'
const OUTCOME_CANCELLED = 'cancelled'

interface DemoRunResult {
	readonly outcome: string
	readonly output: Struct
}

interface DemoRun {
	readonly part: string
	readonly startedAt: Timestamp
	ticks: number
	readonly timer: ReturnType<typeof setInterval>
	readonly settle: (result: DemoRunResult) => void
}

function readPart(input: Struct | undefined): string {
	const kind = input?.fields[PART_INPUT_KEY]?.kind
	return kind?.case === 'stringValue' ? kind.value : DEFAULT_PART
}

function progressOf(run: DemoRun) {
	const stepIndex = Math.floor(run.ticks / TICKS_PER_STEP)
	return {
		message: `${STEP_NAMES[stepIndex]} (${run.part})`,
		fraction: run.ticks / TICKS_PER_RUN,
	}
}

/**
 * The demo task, which handles one part in a fixed sequence of steps over a few seconds. `Run`
 * answers when the run ends, as the real RPC does, and its timer exists only while a run is in
 * flight.
 */
export const demoResource = defineDemoResource<typeof TaskService>({
	type: 'service',
	subtype: 'task',
	service: 'viam.service.task.v1.TaskService',
	create: () => {
		let activeRun: DemoRun | undefined
		let lastResult: DemoRunResult | undefined

		function finish(outcome: string): void {
			const run = activeRun
			if (run === undefined) {
				return
			}
			activeRun = undefined
			clearInterval(run.timer)
			lastResult = {
				outcome,
				output: Struct.fromJson({
					part: run.part,
					stepsCompleted: Math.floor(run.ticks / TICKS_PER_STEP),
				}),
			}
			run.settle(lastResult)
		}

		function tick(): void {
			if (activeRun === undefined) {
				return
			}
			activeRun.ticks += 1
			if (activeRun.ticks >= TICKS_PER_RUN) {
				finish(OUTCOME_DONE)
			}
		}

		function startRun(part: string): Promise<DemoRunResult> {
			if (activeRun !== undefined) {
				throw new ConnectError('a run is already in flight', Code.FailedPrecondition)
			}
			return new Promise((settle) => {
				activeRun = {
					part,
					startedAt: Timestamp.now(),
					ticks: 0,
					timer: setInterval(tick, TICK_PERIOD_MS),
					settle,
				}
			})
		}

		return {
			handlers: {
				run: async (request) => ({ result: await startRun(readPart(request.input)) }),
				stop: () => {
					finish(OUTCOME_CANCELLED)
					return {}
				},
				getTaskStatus: () =>
					activeRun === undefined
						? { phase: TaskPhase.IDLE, lastResult }
						: {
								phase: TaskPhase.RUNNING,
								lastResult,
								startedAt: activeRun.startedAt,
								progress: progressOf(activeRun),
							},
			},
			dispose: () => {
				finish(OUTCOME_CANCELLED)
			},
		}
	},
})
