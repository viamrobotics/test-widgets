import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { VisionClient } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../GetPropertiesWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const PROPS = { partID: 'test-part', resourceName: 'test-vision' }

const row = (name: string) => screen.getByRole('group', { name })

const NO_SUPPORT = {
	classificationsSupported: false,
	detectionsSupported: false,
	objectPointCloudsSupported: false,
	detections3dSupported: false,
	defaultCamera: 'camera-1',
}

describe('GetPropertiesWidget', () => {
	beforeEach(() => {
		localStorage.clear()
		stageQuery(VisionClient, 'getProperties', { data: NO_SUPPORT })
	})

	it('polls once a second, and stops polling when Pause is pressed', async () => {
		render(Subject, { props: PROPS })
		expect(queryRequest('getProperties').options, 'before Pause').toMatchObject({
			refetchInterval: 1000,
		})

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(queryRequest('getProperties').options, 'after Pause').toMatchObject({
			refetchInterval: false,
		})
	})

	it('reads GetProperties again on Refresh while paused', async () => {
		render(Subject, { props: PROPS })
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		const fetchesBefore = queryRequest('getProperties').fetches

		await userEvent.click(screen.getByRole('button', { name: 'Refresh' }))

		expect(queryRequest('getProperties').fetches, 'fetches after Refresh').toBe(fetchesBefore + 1)
	})

	it.each([
		{ label: 'Classifications', property: 'classificationsSupported' },
		{ label: 'Detections', property: 'detectionsSupported' },
		{ label: 'Object point clouds', property: 'objectPointCloudsSupported' },
		{ label: '3D detections', property: 'detections3dSupported' },
	])('reads only $label as Supported when only $property is true', ({ label, property }) => {
		stageQuery(VisionClient, 'getProperties', { data: { ...NO_SUPPORT, [property]: true } })

		render(Subject, { props: PROPS })

		const texts = Object.fromEntries(
			['Classifications', 'Detections', 'Object point clouds', '3D detections'].map((name) => [
				name,
				row(name).textContent.trim(),
			])
		)
		expect(texts).toEqual({
			Classifications: 'Not supported',
			Detections: 'Not supported',
			'Object point clouds': 'Not supported',
			'3D detections': 'Not supported',
			[label]: 'Supported',
		})
	})

	it('reads the default camera by name', () => {
		stageQuery(VisionClient, 'getProperties', {
			data: { ...NO_SUPPORT, defaultCamera: 'camera-1' },
		})

		render(Subject, { props: PROPS })

		expect(row('Default camera').textContent.trim()).toBe('camera-1')
	})

	it('reads an empty default camera as -', () => {
		stageQuery(VisionClient, 'getProperties', { data: { ...NO_SUPPORT, defaultCamera: '' } })

		render(Subject, { props: PROPS })

		expect(row('Default camera').textContent.trim()).toBe('-')
	})

	it('draws the loading bar above busy rows while the first read is in flight', () => {
		stageQuery(VisionClient, 'getProperties', {})

		render(Subject, { props: PROPS })

		expect(screen.getByRole('progressbar')).toHaveAccessibleName('Loading')
		const rows = screen.getByRole('group', { name: '3D detections' })
		expect(rows).toBeInTheDocument()
		expect(rows.closest('[aria-busy]')).toHaveAttribute('aria-busy', 'true')
	})

	it('names the failed read in the GetProperties error indicator', () => {
		stageQuery(VisionClient, 'getProperties', { error: new Error('vision unreachable') })

		render(Subject, { props: PROPS })

		expect(screen.getByRole('button', { name: /^GetProperties: / })).toHaveAccessibleName(
			'GetProperties: 1 error, copy to clipboard'
		)
	})
})
