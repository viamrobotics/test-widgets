import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { Detection, VisionClient } from '@viamrobotics/sdk'
import {
	queryRequest,
	resourceStatus,
	stageQuery,
	stageResourceStatuses,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../GetDetectionsFromCameraWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const PROPS = { partID: 'test-part', resourceName: 'test-vision' }

const stageCameras = (...names: string[]) => {
	stageResourceStatuses(names.map((name) => resourceStatus({ name, subtype: 'camera' })))
}

describe('GetDetectionsFromCamera widget', () => {
	beforeEach(() => {
		localStorage.clear()
		stageQuery(VisionClient, 'getDetectionsFromCamera', { data: [] })
	})

	it('polls once a second, and stops polling when Pause is pressed', async () => {
		render(Subject, { props: PROPS })
		expect(queryRequest('getDetectionsFromCamera').options, 'before Pause').toMatchObject({
			refetchInterval: 1000,
		})

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(queryRequest('getDetectionsFromCamera').options, 'after Pause').toMatchObject({
			refetchInterval: false,
		})
	})

	it("sends the Camera row's camera", () => {
		stageCameras('cam-1')

		render(Subject, { props: PROPS })

		expect(screen.getByRole('combobox', { name: 'Camera' })).toHaveTextContent('cam-1')
		expect(queryRequest('getDetectionsFromCamera').args).toEqual(['cam-1'])
	})

	it('hides the Camera row and sends the cameraName it is given', () => {
		stageCameras('cam-1')

		render(Subject, { props: { ...PROPS, cameraName: 'cam-2' } })

		expect(screen.queryByRole('combobox', { name: 'Camera' })).not.toBeInTheDocument()
		expect(queryRequest('getDetectionsFromCamera').args).toEqual(['cam-2'])
	})

	it('draws a row for each detection in the response', () => {
		stageQuery(VisionClient, 'getDetectionsFromCamera', {
			data: [
				new Detection({
					xMin: 1n,
					yMin: 2n,
					xMax: 3n,
					yMax: 4n,
					confidence: 0.5,
					className: 'dog',
				}),
			],
		})

		render(Subject, { props: PROPS })

		expect(
			within(screen.getByRole('list', { name: 'Detections' })).getByRole('listitem')
		).toHaveTextContent('dog 50.00 % (1, 2) to (3, 4)')
	})

	it('reads - when the read returns no detections', () => {
		render(Subject, { props: PROPS })

		expect(screen.getByRole('group', { name: 'Detections' })).toHaveTextContent('-')
	})

	it('names the failed read in the GetDetectionsFromCamera error indicator', () => {
		stageQuery(VisionClient, 'getDetectionsFromCamera', { error: new Error('vision unreachable') })

		render(Subject, { props: PROPS })

		expect(screen.getByRole('button', { name: /^GetDetectionsFromCamera: / })).toHaveAccessibleName(
			'GetDetectionsFromCamera: 1 error, copy to clipboard'
		)
	})
})
