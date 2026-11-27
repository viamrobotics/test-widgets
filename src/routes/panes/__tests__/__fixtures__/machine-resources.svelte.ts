import { robotApi } from '@viamrobotics/sdk'

export const resourceStatus = (name: string, subtype: string, type = 'component') => ({
	name: { name, namespace: 'rdk', type, subtype },
	state: robotApi.ResourceStatus_State.READY,
	revision: '1',
	error: '',
})

export const DEFAULT_RESOURCE_STATUSES = [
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
]

class MachineResources {
	/** The resources the mocked machine status reports. A spec reassigns it to add or drop one. */
	current = $state.raw(DEFAULT_RESOURCE_STATUSES)

	/** The error the mocked machine status query reports. */
	error = $state.raw<Error | null>(null)

	/** Whether the mocked machine status has not arrived yet. */
	isLoading = $state(false)

	reset() {
		this.current = DEFAULT_RESOURCE_STATUSES
		this.error = null
		this.isLoading = false
	}
}

export const machineResources = new MachineResources()
