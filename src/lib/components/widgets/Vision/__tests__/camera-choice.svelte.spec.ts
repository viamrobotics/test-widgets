import {
	resourceStatus,
	stageResourceStatuses,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { flushSync } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { createCameraChoice, DEFAULT_CAMERA_NAME } from '../camera-choice.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

let cleanup: (() => void) | undefined

const stageCameras = (names: string[]) => {
	stageResourceStatuses(names.map((name) => resourceStatus({ name, subtype: 'camera' })))
}

const choose = (names: string[], defaultCamera?: string) => {
	stageCameras(names)
	let choice: ReturnType<typeof createCameraChoice> | undefined
	cleanup = $effect.root(() => {
		choice = createCameraChoice(
			() => 'part-1',
			() => defaultCamera
		)
	})
	if (!choice) throw new Error('createCameraChoice did not run')
	return choice
}

afterEach(() => {
	cleanup?.()
})

describe('createCameraChoice', () => {
	it("starts on the machine's first camera", () => {
		expect(choose(['cam-1', 'cam-2']).cameraName).toBe('cam-1')
	})

	it('starts on the default camera when the machine lists none', () => {
		expect(choose([]).cameraName).toBe(DEFAULT_CAMERA_NAME)
	})

	it('holds a pick of the default camera over the first camera', () => {
		const choice = choose(['cam-1'])

		choice.pick(DEFAULT_CAMERA_NAME)
		flushSync()

		expect(choice.cameraName).toBe(DEFAULT_CAMERA_NAME)
	})

	it('starts on the service default camera when the machine lists it', () => {
		expect(choose(['cam-1', 'cam-2'], 'cam-2').cameraName).toBe('cam-2')
	})

	it.each([
		{ defaultCamera: '', label: 'empty' },
		{ defaultCamera: 'cam-9', label: 'unknown' },
		{ defaultCamera: undefined, label: 'unanswered' },
	])('starts on the first camera when the default is $label', ({ defaultCamera }) => {
		expect(choose(['cam-1', 'cam-2'], defaultCamera).cameraName).toBe('cam-1')
	})

	it('holds a pick over the service default camera', () => {
		const choice = choose(['cam-1', 'cam-2'], 'cam-2')

		choice.pick('cam-1')
		flushSync()

		expect(choice.cameraName).toBe('cam-1')
	})

	it('falls back to the preselected camera when the pick leaves the machine list', () => {
		const choice = choose(['cam-1', 'cam-2'], 'cam-2')
		choice.pick('cam-1')
		flushSync()

		stageCameras(['cam-2'])
		flushSync()

		expect(choice.cameraName).toBe('cam-2')
	})

	it('does not retake the pick when the camera comes back', () => {
		const choice = choose(['cam-1', 'cam-2'], 'cam-2')
		choice.pick('cam-1')
		flushSync()
		stageCameras(['cam-2'])
		flushSync()

		stageCameras(['cam-1', 'cam-2'])
		flushSync()

		expect(choice.cameraName).toBe('cam-2')
	})

	it('moves to the first camera when the list arrives after the choice was made', () => {
		const choice = choose([])
		expect(choice.cameraName, 'before the list arrives').toBe(DEFAULT_CAMERA_NAME)

		stageCameras(['cam-1', 'cam-2'])
		flushSync()

		expect(choice.cameras, 'cameras after the list arrives').toEqual(['cam-1', 'cam-2'])
		expect(choice.cameraName, 'camera after the list arrives').toBe('cam-1')
	})
})
