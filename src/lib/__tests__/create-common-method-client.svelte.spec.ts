import {
	ArmClient,
	GenericServiceClient,
	MachineConnectionEvent,
	RobotClient,
} from '@viamrobotics/sdk'
import {
	stageConnectionStatus,
	stubRobotClient,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { createCommonMethodClient } from '../create-common-method-client.svelte'

const arm = { namespace: 'rdk', type: 'component', subtype: 'arm', name: 'my-arm' }

function createClient(resource = arm) {
	return createCommonMethodClient(
		() => resource,
		() => 'part-id',
		() => resource.name
	)
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('createCommonMethodClient', () => {
	beforeEach(() => {
		stubRobotClient(new RobotClient())
	})

	it('builds the client class of the resource once the machine is connected', () => {
		const client = createClient()

		expect(client.current).toBeInstanceOf(ArmClient)
		expect(client.current).toHaveProperty('name', 'my-arm')
	})

	it('builds the service client class for a service resource', () => {
		const client = createClient({
			namespace: 'rdk',
			type: 'service',
			subtype: 'generic',
			name: 'my-generic',
		})

		expect(client.current).toBeInstanceOf(GenericServiceClient)
	})

	it('tags the client with the part ID so its queries invalidate by part', () => {
		const client = createClient()

		expect(client.current).toHaveProperty('partID', 'part-id')
	})

	it('names the part and the resource it was made for', () => {
		const client = createClient()

		expect(client.partID).toBe('part-id')
		expect(client.name).toBe('my-arm')
	})

	it('builds no client before the robot client exists', () => {
		stubRobotClient(undefined)

		expect(createClient().current).toBeUndefined()
	})

	it.each([
		['connecting', MachineConnectionEvent.CONNECTING],
		['disconnected', MachineConnectionEvent.DISCONNECTED],
		['reconnecting', MachineConnectionEvent.RECONNECTING],
		['an unknown status', undefined],
	])('builds no client while the machine is %s', (_label, status) => {
		stageConnectionStatus(status)

		expect(createClient().current).toBeUndefined()
	})

	it('builds a client once the machine connects', () => {
		stageConnectionStatus(MachineConnectionEvent.CONNECTING)
		const client = createClient()
		expect(client.current).toBeUndefined()

		stageConnectionStatus(MachineConnectionEvent.CONNECTED)

		expect(client.current).toBeInstanceOf(ArmClient)
	})

	it('builds no client for an ML model, which has no DoCommand', () => {
		const client = createClient({
			namespace: 'rdk',
			type: 'service',
			subtype: 'mlmodel',
			name: 'my-model',
		})

		expect(client.current).toBeUndefined()
	})

	it('builds no client for a subtype the UI does not know', () => {
		const client = createClient({
			namespace: 'rdk',
			type: 'component',
			subtype: 'not-a-subtype',
			name: 'x',
		})

		expect(client.current).toBeUndefined()
	})
})
