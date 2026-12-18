import { TaskPhase } from '@viamrobotics/sdk'

const PHASE_LABELS: Record<TaskPhase, string> = {
	[TaskPhase.UNSPECIFIED]: 'Unknown',
	[TaskPhase.IDLE]: 'Idle',
	[TaskPhase.RUNNING]: 'Running',
}

/** The phase as a reader sees it, such as `Running`. */
export function taskPhaseLabel(phase: TaskPhase): string {
	return PHASE_LABELS[phase]
}
