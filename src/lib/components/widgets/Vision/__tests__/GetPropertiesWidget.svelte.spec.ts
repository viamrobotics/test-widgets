import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { VisionClient } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../GetPropertiesWidget.svelte'

const props = { partID: 'test-part', resourceName: 'test-vision' }

const noSupport = {
	classificationsSupported: false,
	detectionsSupported: false,
	objectPointCloudsSupported: false,
	detections3dSupported: false,
	defaultCamera: 'camera-1',
}

function row(name: string) {
	return screen.getByRole('group', { name })
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('GetPropertiesWidget', () => {
	beforeEach(() => {
		localStorage.clear()
		stageQuery(VisionClient, 'getProperties', { data: noSupport })
	})

	it('reads getProperties once, without polling', () => {
		render(Subject, { props })

		expect(queryRequest('getProperties').options.refetchInterval).toBe(false)
	})

	it('reads getProperties again on Refresh', async () => {
		render(Subject, { props })
		const fetchesBefore = queryRequest('getProperties').fetches

		await userEvent.click(screen.getByRole('button', { name: 'Refresh properties' }))

		expect(queryRequest('getProperties').fetches).toBe(fetchesBefore + 1)
	})

	it.each([
		{ label: 'Classifications', property: 'classificationsSupported' },
		{ label: 'Detections', property: 'detectionsSupported' },
		{ label: 'Object point clouds', property: 'objectPointCloudsSupported' },
		{ label: '3D detections', property: 'detections3dSupported' },
	])('reads only $label as Supported when only $property is true', ({ label, property }) => {
		stageQuery(VisionClient, 'getProperties', { data: { ...noSupport, [property]: true } })

		render(Subject, { props })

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
			data: { ...noSupport, defaultCamera: 'camera-1' },
		})

		render(Subject, { props })

		expect(row('Default camera').textContent.trim()).toBe('camera-1')
	})

	it('reads an empty default camera as -', () => {
		stageQuery(VisionClient, 'getProperties', { data: { ...noSupport, defaultCamera: '' } })

		render(Subject, { props })

		expect(row('Default camera').textContent.trim()).toBe('-')
	})

	it('draws the loading bar above busy rows while the first read is in flight', () => {
		stageQuery(VisionClient, 'getProperties', {})

		render(Subject, { props })

		expect(screen.getByRole('progressbar')).toHaveAccessibleName('Loading')
		const rows = screen.getByRole('group', { name: '3D detections' })
		expect(rows).toBeInTheDocument()
		expect(rows.closest('[aria-busy]')).toHaveAttribute('aria-busy', 'true')
	})

	it('names the failed read in the GetProperties error indicator', () => {
		stageQuery(VisionClient, 'getProperties', { error: new Error('vision unreachable') })

		render(Subject, { props })

		expect(screen.getByRole('button', { name: /^GetProperties: / })).toHaveAccessibleName(
			'GetProperties: 1 error, copy to clipboard'
		)
	})
})
