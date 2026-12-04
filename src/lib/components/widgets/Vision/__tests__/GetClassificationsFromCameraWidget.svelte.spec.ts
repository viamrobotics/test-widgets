import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { Classification, VisionClient } from '@viamrobotics/sdk'
import {
	queryRequest,
	resourceStatus,
	stageQuery,
	stageResourceStatuses,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../GetClassificationsFromCameraWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const PROPS = { partID: 'test-part', resourceName: 'test-vision' }

const stageCameras = (...names: string[]) => {
	stageResourceStatuses(names.map((name) => resourceStatus({ name, subtype: 'camera' })))
}

const typeCount = async (text: string) => {
	const field = screen.getByRole('spinbutton', { name: 'Count' })
	await userEvent.clear(field)
	if (text !== '') await userEvent.type(field, text)
}

describe('GetClassificationsFromCamera widget', () => {
	beforeEach(() => {
		localStorage.clear()
		stageQuery(VisionClient, 'getClassificationsFromCamera', { data: [] })
	})

	it('polls once a second, and stops polling when Pause is pressed', async () => {
		render(Subject, { props: PROPS })
		expect(queryRequest('getClassificationsFromCamera').options, 'before Pause').toMatchObject({
			enabled: true,
			refetchInterval: 1000,
		})

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(queryRequest('getClassificationsFromCamera').options, 'after Pause').toMatchObject({
			refetchInterval: false,
		})
	})

	it("sends the Camera row's camera", () => {
		stageCameras('cam-1')

		render(Subject, { props: PROPS })

		expect(queryRequest('getClassificationsFromCamera').args?.[0]).toBe('cam-1')
	})

	it('starts the Count at 3 and sends it as n', () => {
		render(Subject, { props: PROPS })

		expect(screen.getByRole('spinbutton', { name: 'Count' })).toHaveValue(3)
		expect(queryRequest('getClassificationsFromCamera').args?.[1]).toBe(3)
	})

	it('sends the Count as n', async () => {
		render(Subject, { props: PROPS })

		await typeCount('7')

		expect(queryRequest('getClassificationsFromCamera').args).toEqual(['', 7])
	})

	it.each([
		{ text: '0', label: 'below 1' },
		{ text: '1.5', label: 'not a whole number' },
		{ text: '', label: 'cleared' },
	])('stops polling while the Count is $label', async ({ text }) => {
		render(Subject, { props: PROPS })

		await typeCount(text)

		expect(queryRequest('getClassificationsFromCamera').options).toMatchObject({ enabled: false })
	})

	it.each([
		{ text: '0', label: 'below 1' },
		{ text: '1.5', label: 'not a whole number' },
		{ text: '', label: 'cleared' },
	])('says under the Count why polling stopped when it is $label', async ({ text }) => {
		render(Subject, { props: PROPS })

		await typeCount(text)

		expect(screen.getByText('Enter a whole count of at least 1.')).toBeVisible()
		expect(screen.getByRole('spinbutton', { name: 'Count' })).toHaveAccessibleDescription(
			'Enter a whole count of at least 1.'
		)
	})

	it('hides the Camera row and sends the cameraName it is given', () => {
		stageCameras('cam-1')

		render(Subject, { props: { ...PROPS, cameraName: 'cam-2' } })

		expect(screen.queryByRole('combobox', { name: 'Camera' })).not.toBeInTheDocument()
		expect(queryRequest('getClassificationsFromCamera').args).toEqual(['cam-2', 3])
	})

	it('draws a row for each classification in the response', () => {
		stageQuery(VisionClient, 'getClassificationsFromCamera', {
			data: [new Classification({ className: 'tabby cat', confidence: 0.912 })],
		})

		render(Subject, { props: PROPS })

		expect(
			within(screen.getByRole('list', { name: 'Classifications' })).getByRole('listitem')
		).toHaveTextContent('tabby cat 91.20 %')
	})

	it('reads - when the read returns no classifications', () => {
		render(Subject, { props: PROPS })

		expect(screen.getByRole('group', { name: 'Classifications' })).toHaveTextContent('-')
	})

	it('names the failed read in the GetClassificationsFromCamera error indicator', () => {
		stageQuery(VisionClient, 'getClassificationsFromCamera', {
			error: new Error('vision unreachable'),
		})

		render(Subject, { props: PROPS })

		expect(
			screen.getByRole('button', { name: /^GetClassificationsFromCamera: / })
		).toHaveAccessibleName('GetClassificationsFromCamera: 1 error, copy to clipboard')
	})
})
