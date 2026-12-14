import { StateMachineStatus } from '@viamrobotics/sdk'

const STATUS_LABELS: Record<StateMachineStatus, string> = {
	[StateMachineStatus.UNSPECIFIED]: 'Unknown',
	[StateMachineStatus.RUNNING]: 'Running',
	[StateMachineStatus.STOPPED]: 'Stopped',
	[StateMachineStatus.FAULTED]: 'Faulted',
}

/** The status as a reader sees it, such as `Running`. */
export function stateMachineStatusLabel(status: StateMachineStatus): string {
	return STATUS_LABELS[status]
}
