import { robotApi } from '@viamrobotics/sdk'

export function resourceStatus(name: string, subtype: string, type = 'component') {
	return {
		name: { name, namespace: 'rdk', type, subtype },
		state: robotApi.ResourceStatus_State.READY,
		revision: '1',
		error: '',
	}
}

export const defaultResourceStatuses = [
	resourceStatus('motor-1', 'motor'),
	resourceStatus('motor-2', 'motor'),
	resourceStatus('arm-1', 'arm'),
	resourceStatus('motion-1', 'motion', 'service'),
	resourceStatus('base-1', 'base'),
	resourceStatus('gantry-1', 'gantry'),
	resourceStatus('servo-1', 'servo'),
	resourceStatus('gripper-1', 'gripper'),
	resourceStatus('board-1', 'board'),
	resourceStatus('switch-1', 'switch'),
	resourceStatus('button-1', 'button'),
	resourceStatus('sensor-1', 'sensor'),
	resourceStatus('movement-sensor-1', 'movement_sensor'),
	resourceStatus('power-sensor-1', 'power_sensor'),
	resourceStatus('encoder-1', 'encoder'),
	resourceStatus('input-controller-1', 'input_controller'),
	resourceStatus('audio-input-1', 'audio_in'),
	resourceStatus('audio-output-1', 'audio_out'),
	resourceStatus('discovery-1', 'discovery', 'service'),
	resourceStatus('ml-model-1', 'mlmodel', 'service'),
	resourceStatus('state-machine-1', 'state_machine', 'service'),
	resourceStatus('task-1', 'task', 'service'),
]

class MachineResources {
	current = $state.raw(defaultResourceStatuses)

	error = $state.raw<Error | null>(null)

	isLoading = $state(false)

	reset() {
		this.current = defaultResourceStatuses
		this.error = null
		this.isLoading = false
	}
}

export const machineResources = new MachineResources()
