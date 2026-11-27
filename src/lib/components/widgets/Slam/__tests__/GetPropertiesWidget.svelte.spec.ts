import { fireEvent, render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { slamApi, SlamClient } from '@viamrobotics/sdk'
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

const stageProperties = (overrides: Partial<slamApi.GetPropertiesResponse> = {}) => {
	stageQuery(SlamClient, 'getProperties', {
		data: new slamApi.GetPropertiesResponse({
			cloudSlam: false,
			mappingMode: slamApi.MappingMode.LOCALIZE_ONLY,
			internalStateFileType: 'pbstream',
			sensorInfo: [],
			...overrides,
		}),
	})
}

const renderSubject = () =>
	render(Subject, {
		props: { partID: 'test-part', resourceName: 'test-slam' },
	})

describe('SLAM GetProperties widget', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('shows the query error in the section indicator', async () => {
		stageQuery(SlamClient, 'getProperties', { error: new Error('slam unreachable') })

		renderSubject()
		await fireEvent.focusIn(
			screen.getByRole('button', { name: 'GetProperties: 1 error, copy to clipboard' })
		)

		expect(screen.getByText(/slam unreachable/iu)).toBeInTheDocument()
	})

	it('polls getProperties every second', () => {
		renderSubject()

		expect(queryRequest('getProperties').options.refetchInterval).toBe(1000)
	})

	it('stops polling getProperties while Pause is pressed', async () => {
		stageProperties()
		renderSubject()

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(queryRequest('getProperties').options.refetchInterval).toBe(false)
	})

	it('refetches getProperties when Refresh is pressed', async () => {
		stageProperties()
		renderSubject()
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		const fetchesBefore = queryRequest('getProperties').fetches

		await userEvent.click(screen.getByRole('button', { name: 'Refresh' }))

		expect(queryRequest('getProperties').fetches).toBe(fetchesBefore + 1)
	})

	it.each([
		[slamApi.MappingMode.CREATE_NEW_MAP, 'Create new map'],
		[slamApi.MappingMode.LOCALIZE_ONLY, 'Localize only'],
		[slamApi.MappingMode.UPDATE_EXISTING_MAP, 'Update existing map'],
	])('labels mapping mode %i as %s', (mappingMode, label) => {
		stageProperties({ mappingMode })

		renderSubject()

		expect(screen.getByRole('group', { name: 'Mapping mode' })).toHaveTextContent(label)
	})

	it.each([
		{ cloudSlam: true, text: 'Yes', dotClass: 'status-dot-success' },
		{ cloudSlam: false, text: 'No', dotClass: 'status-dot-disabled' },
	])(
		'shows Cloud SLAM as $text with its dot in the $dotClass state',
		({ cloudSlam, text, dotClass }) => {
			stageProperties({ cloudSlam })

			renderSubject()

			const group = within(screen.getByRole('group', { name: 'Cloud SLAM' }))
			expect(group.getByText(text)).toBeInTheDocument()
			expect(group.getByRole('img', { hidden: true })).toHaveClass(dotClass)
		}
	)

	it('hides the dot from assistive technology, since the Yes or No beside it says the state', () => {
		stageProperties()

		renderSubject()

		const group = within(screen.getByRole('group', { name: 'Cloud SLAM' }))
		expect(group.queryByRole('img')).not.toBeInTheDocument()
		expect(group.getByRole('img', { hidden: true })).toHaveAttribute('aria-hidden', 'true')
	})

	it('shows the internal state file type', () => {
		stageProperties()

		renderSubject()

		expect(screen.getByRole('group', { name: 'Internal state file type' })).toHaveTextContent(
			'pbstream'
		)
	})

	it('renders a row per sensor with its type', () => {
		stageProperties({
			sensorInfo: [
				new slamApi.SensorInfo({ name: 'lidar-1', type: slamApi.SensorType.CAMERA }),
				new slamApi.SensorInfo({ name: 'imu-1', type: slamApi.SensorType.MOVEMENT_SENSOR }),
			],
		})

		renderSubject()

		const items = screen.getAllByRole('listitem')

		expect(items).toHaveLength(2)
		expect(items[0]).toMatchTextContent('lidar-1')
		expect(items[0]).toMatchTextContent('Camera')
		expect(items[1]).toMatchTextContent('imu-1')
		expect(items[1]).toMatchTextContent('Movement sensor')
	})

	it('reads - for a sensor of an unspecified type', () => {
		stageProperties({
			sensorInfo: [
				new slamApi.SensorInfo({ name: 'lidar-1', type: slamApi.SensorType.UNSPECIFIED }),
			],
		})

		renderSubject()

		expect(within(screen.getByRole('listitem')).getByText('-')).toBeInTheDocument()
	})

	it('reads - for every missing value', () => {
		stageQuery(SlamClient, 'getProperties', { error: new Error('slam unreachable') })
		renderSubject()

		expect(screen.getAllByText('-')).toHaveLength(4)
		expect(screen.queryByRole('img', { hidden: true })).not.toBeInTheDocument()
	})

	it('reads - for Cloud SLAM, not Yes or No, while the properties are missing', () => {
		stageQuery(SlamClient, 'getProperties', { error: new Error('slam unreachable') })
		renderSubject()

		const group = screen.getByRole('group', { name: 'Cloud SLAM' })
		expect(group).toHaveTextContent('-')
		expect(group.textContent).not.toMatch(/yes|no/iu)
	})

	it.each([
		{ label: 'Mapping mode', overrides: { mappingMode: slamApi.MappingMode.UNSPECIFIED } },
		{ label: 'Internal state file type', overrides: { internalStateFileType: '' } },
	])('reads - for an unspecified or empty $label', ({ label, overrides }) => {
		stageProperties(overrides)

		renderSubject()

		expect(screen.getByRole('group', { name: label })).toHaveTextContent('-')
	})
})
