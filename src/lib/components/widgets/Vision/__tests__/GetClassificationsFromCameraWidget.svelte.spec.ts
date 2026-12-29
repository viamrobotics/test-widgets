import { fireEvent, render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { Classification, VisionClient } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import '../../../../../app.css'
import Subject from '../GetClassificationsFromCameraWidget.svelte'
import { stageCameras } from './fixtures/stage-cameras.ts'
import { typeCount } from './fixtures/type-count.ts'

const props = { partID: 'test-part', resourceName: 'test-vision' }

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('GetClassificationsFromCamera widget', () => {
	beforeEach(() => {
		localStorage.clear()
		stageQuery(VisionClient, 'getClassificationsFromCamera', { data: [] })
	})

	it('polls once a second, and stops polling when Pause is pressed', async () => {
		render(Subject, { props })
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
		stageCameras(['cam-1'])

		render(Subject, { props })

		expect(queryRequest('getClassificationsFromCamera').args?.[0]).toBe('cam-1')
	})

	it('starts the Count at 3 and sends it as n', () => {
		render(Subject, { props })

		expect(screen.getByRole('spinbutton', { name: 'Count' })).toHaveValue(3)
		expect(queryRequest('getClassificationsFromCamera').args?.[1]).toBe(3)
	})

	it('starts the Camera and Count boxes at one x', async () => {
		render(Subject, { props })
		await document.fonts.ready

		const camera = screen.getByRole('combobox', { name: 'Camera' }).getBoundingClientRect()
		const count = screen.getByRole('spinbutton', { name: 'Count' })

		// The border is drawn by the group around the input and its steppers.
		const box = count.parentElement?.getBoundingClientRect()

		expect(camera.width).toBeGreaterThan(0)
		expect(box?.left).toBeCloseTo(camera.left, 0)
	})

	it('sends the Count as n', async () => {
		render(Subject, { props })

		await typeCount('7')

		expect(queryRequest('getClassificationsFromCamera').args).toEqual(['', 7])
	})

	it.each([
		{ text: '0', label: 'below 1' },
		{ text: '1.5', label: 'not a whole number' },
		{ text: '', label: 'cleared' },
	])('stops polling while the Count is $label', async ({ text }) => {
		render(Subject, { props })

		await typeCount(text)

		expect(queryRequest('getClassificationsFromCamera').options).toMatchObject({ enabled: false })
	})

	it.each([
		{ text: '0', label: 'below 1' },
		{ text: '1.5', label: 'not a whole number' },
		{ text: '', label: 'cleared' },
	])('says under the Count why polling stopped when it is $label', async ({ text }) => {
		render(Subject, { props })

		await typeCount(text)

		// Typing `0` over an empty field closes the message, so focus returns to read it.
		const field = screen.getByRole('spinbutton', { name: 'Count' })
		await fireEvent.focusOut(field)
		await fireEvent.focusIn(field)

		expect(await screen.findByRole('tooltip')).toHaveTextContent(
			'Enter a whole count of at least 1.'
		)

		expect(screen.getByRole('spinbutton', { name: 'Count' })).toHaveAccessibleDescription(
			'Enter a whole count of at least 1.'
		)
	})

	it('hides the Camera row and sends the cameraName it is given', () => {
		stageCameras(['cam-1'])

		render(Subject, { props: { ...props, cameraName: 'cam-2' } })

		expect(screen.queryByRole('combobox', { name: 'Camera' })).not.toBeInTheDocument()
		expect(queryRequest('getClassificationsFromCamera').args).toEqual(['cam-2', 3])
	})

	it('draws a row for each classification in the response', () => {
		stageQuery(VisionClient, 'getClassificationsFromCamera', {
			data: [new Classification({ className: 'tabby cat', confidence: 0.912 })],
		})

		render(Subject, { props })

		expect(
			within(screen.getByRole('list', { name: 'Classifications' })).getByRole('listitem')
		).toHaveTextContent('tabby cat 91.20 %')
	})

	it('reads - when the read returns no classifications', () => {
		render(Subject, { props })

		expect(screen.getByRole('group', { name: 'Classifications' })).toHaveTextContent('-')
	})

	it('names the failed read in the GetClassificationsFromCamera error indicator', () => {
		stageQuery(VisionClient, 'getClassificationsFromCamera', {
			error: new Error('vision unreachable'),
		})

		render(Subject, { props })

		expect(
			screen.getByRole('button', { name: /^GetClassificationsFromCamera: / })
		).toHaveAccessibleName('GetClassificationsFromCamera: 1 error, show details')
	})
})
