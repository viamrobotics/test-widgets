import '../../../../../app.css'

import type { MapPose } from '#lib/components/Slam/map2d/map-pose.js'

import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import {
	MachineConnectionEvent,
	motionApi,
	MotionClient,
	slamApi,
	SlamClient,
	SlamPosition,
} from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import {
	queryRequest,
	stageConnectionStatus,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { Vector2, Vector3 } from 'three'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import MoveOnMapControl from '../MoveOnMapControl.svelte'
import Subject from '../SlamMapControl.svelte'
import { endPositionField } from './fixtures/end-position-field.ts'

const drawnMap = vi.hoisted((): { props: MapProps | undefined } => ({ props: undefined }))

const widgetProps = { partID: 'test-part', resourceName: 'test-slam' }

const CLOUD_SLAM_DOCS_URL = 'https://docs.viam.com/operate/reference/services/slam/cloudslam/'

interface MapProps {
	legendOpen?: boolean
	basePose?: MapPose
	motionPath?: Float32Array
	destination?: Vector2
	onclick: (value: Vector3) => void
}

function mapProps() {
	return drawnMap.props
}

function stageSlam(
	options: {
		cloudSlam?: boolean
		mappingMode?: slamApi.MappingMode
		hasPosition?: boolean
	} = {}
) {
	const {
		cloudSlam = false,
		mappingMode = slamApi.MappingMode.UNSPECIFIED,
		hasPosition = true,
	} = options

	stageQuery(SlamClient, 'getProperties', {
		data: new slamApi.GetPropertiesResponse({ cloudSlam, mappingMode }),
	})

	stageQuery(
		SlamClient,
		'getPosition',
		hasPosition
			? {
					data: new SlamPosition({
						pose: { x: 1000, y: 2000, z: 0, oX: 0, oY: 0, oZ: 1, theta: 90 },
					}),
				}
			: {}
	)

	stageQuery(SlamClient, 'getPointCloudMap', { data: new Uint8Array() })
}

function stagePlan(state: motionApi.PlanState) {
	stageQuery(MotionClient, 'getPlan', {
		data: new motionApi.GetPlanResponse({
			currentPlanWithStatus: {
				status: { state },
				plan: {
					steps: [
						{ step: { 'rdk:component:base/base-1': { pose: { x: 1000, y: 2000 } } } },
						{ step: { 'rdk:component:base/base-1': { pose: { x: 3000, y: 4500 } } } },
					],
				},
			},
		}),
	})
}

function renderWithMoveOnMap() {
	render(InWidgetsProvider, {
		props: { component: [Subject, MoveOnMapControl], props: widgetProps },
	})
}

function baseNameField() {
	return screen.getByRole('textbox', { name: 'Base name' })
}

function clickMapAt(x: number, y: number) {
	const props = mapProps()
	if (!props) throw new Error('The 2D map was not drawn')
	props.onclick(new Vector3(x, y, 0))
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

vi.mock('#lib/components/Slam/map2d/index.svelte', () => ({
	default: (_anchor: unknown, props: MapProps) => {
		drawnMap.props = props
	},
}))

describe('Slam Map control', () => {
	beforeEach(() => {
		drawnMap.props = undefined
		stageSlam()
	})

	afterEach(() => {
		window.localStorage.clear()
	})

	it('draws the map as a square as wide as its container', async () => {
		await renderInPane(Subject, { resourceName: 'test-slam' })

		const rect = screen.getByRole('group', { name: '2D map' }).getBoundingClientRect()

		expect(rect.width, 'the 320 px pane the map fills').toBe(320)
		expect(rect.height, 'a square map is as tall as it is wide').toBe(320)
	})

	it('replaces the map with the Cloud SLAM notice', async () => {
		stageSlam({ cloudSlam: true })

		await renderInPane(Subject, { resourceName: 'test-slam' })

		expect(screen.getByText(/This resource is using Cloud SLAM/u)).toBeInTheDocument()
		expect(screen.queryByRole('group', { name: '2D map' })).not.toBeInTheDocument()
	})

	it('links the Cloud SLAM notice to the Cloud SLAM docs', async () => {
		stageSlam({ cloudSlam: true })

		await renderInPane(Subject, { resourceName: 'test-slam' })

		expect(screen.getByRole('link', { name: 'Learn more (opens in a new tab)' })).toHaveAttribute(
			'href',
			CLOUD_SLAM_DOCS_URL
		)
	})

	it('reads neither the position nor the point cloud under Cloud SLAM', async () => {
		stageSlam({ cloudSlam: true })

		await renderInPane(Subject, { resourceName: 'test-slam' })

		expect(queryRequest('getPosition').fetches).toBe(0)
		expect(queryRequest('getPointCloudMap').fetches).toBe(0)
	})

	it('says the machine is offline instead of drawing the map when it is disconnected', async () => {
		stageConnectionStatus(MachineConnectionEvent.DISCONNECTED)

		await renderInPane(Subject, { resourceName: 'test-slam' })

		expect(screen.getByText('This machine is offline')).toBeInTheDocument()
		expect(screen.queryByRole('group', { name: '2D map' })).not.toBeInTheDocument()
	})

	it.each([
		{ width: 671, legendOpen: true },
		{ width: 672, legendOpen: false },
	])('starts the map legend open: $legendOpen at $width px', async ({ width, legendOpen }) => {
		await renderInPane(Subject, { width, resourceName: 'test-slam' })

		await expect.poll(() => mapProps()?.legendOpen).toBe(legendOpen)
	})

	it("fills MoveOnMap's end position from a map click, rounded to five digits", async () => {
		renderWithMoveOnMap()
		await expect.poll(() => mapProps()).toBeDefined()

		clickMapAt(1.234_567, -2.5)

		await vi.waitFor(() => {
			expect(endPositionField('X')).toHaveValue(1.234_57)
		})

		expect(endPositionField('Y')).toHaveValue(-2.5)
	})

	it("draws the destination typed in MoveOnMap's end position on the map", async () => {
		renderWithMoveOnMap()
		await expect.poll(() => mapProps()).toBeDefined()

		await userEvent.type(endPositionField('X'), '3')
		await userEvent.type(endPositionField('Y'), '4')

		await expect.poll(() => mapProps()?.destination).toEqual(new Vector2(3, 4))
	})

	it('draws the base pose in meters, where the method returns millimeters', async () => {
		await renderInPane(Subject, { resourceName: 'test-slam' })

		await expect.poll(() => mapProps()?.basePose).toEqual({ x: 1, y: 2, theta: 90 })
	})

	it('draws no path for an IN_PROGRESS plan until a base is named', async () => {
		stagePlan(motionApi.PlanState.IN_PROGRESS)
		renderWithMoveOnMap()
		await expect.poll(() => mapProps()?.basePose).toBeDefined()
		expect(mapProps()?.motionPath, 'no base is named yet').toBeUndefined()

		await userEvent.type(baseNameField(), 'base-1')

		await expect
			.poll(() => [...(mapProps()?.motionPath ?? [])], { message: 'base-1 is named' })
			.toEqual([1, 2, 3, 4.5])
	})

	it.each([
		{ state: 'UNSPECIFIED', value: motionApi.PlanState.UNSPECIFIED },
		{ state: 'STOPPED', value: motionApi.PlanState.STOPPED },
		{ state: 'SUCCEEDED', value: motionApi.PlanState.SUCCEEDED },
		{ state: 'FAILED', value: motionApi.PlanState.FAILED },
	])('draws no path when the plan is $state', async ({ value }) => {
		stagePlan(value)
		renderWithMoveOnMap()
		await userEvent.type(baseNameField(), 'base-1')

		await expect.poll(() => mapProps()?.basePose).toBeDefined()
		expect(mapProps()?.motionPath).toBeUndefined()
	})

	it.each([
		{ typed: '', motionName: 'builtin' },
		{ typed: 'my-motion', motionName: 'my-motion' },
	])('reads the plan from the $motionName motion service', async ({ typed, motionName }) => {
		renderWithMoveOnMap()
		if (typed !== '') {
			await userEvent.type(screen.getByRole('textbox', { name: 'Motion name' }), typed)
		}

		expect(queryRequest('getPlan').name).toBe(motionName)
	})

	it('shows Loading map until the position and point cloud are read', async () => {
		stageSlam({ hasPosition: false })

		await renderInPane(Subject, { resourceName: 'test-slam' })

		expect(screen.getByRole('progressbar', { name: 'Loading map' })).toBeInTheDocument()
		expect(mapProps()).toBeUndefined()
	})

	describe('when the properties read fails', () => {
		beforeEach(() => {
			stageQuery(SlamClient, 'getProperties', { error: new Error('slam unreachable') })
		})

		it('shows Retry in place of Loading map', async () => {
			await renderInPane(Subject, { resourceName: 'test-slam' })

			expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
			expect(screen.queryByRole('progressbar', { name: 'Loading map' })).not.toBeInTheDocument()
		})

		it("shows the error in the section's error indicator, named after the section", async () => {
			await renderInPane(Subject, { resourceName: 'test-slam' })

			await userEvent.click(screen.getByRole('button', { name: 'Map: 1 error, show details' }))

			expect(screen.getByText(/slam unreachable/u)).toBeInTheDocument()
		})

		it('refetches the properties when Retry is pressed', async () => {
			await renderInPane(Subject, { resourceName: 'test-slam' })
			const fetchesBefore = queryRequest('getProperties').fetches

			await userEvent.click(screen.getByRole('button', { name: 'Retry' }))

			expect(queryRequest('getProperties').fetches).toBe(fetchesBefore + 1)
		})
	})

	it('polls the position, the point cloud and the plan every 5 seconds until Pause', async () => {
		await renderInPane(Subject, { resourceName: 'test-slam' })

		expect(queryRequest('getPosition').options.refetchInterval).toBe(5000)
		expect(queryRequest('getPointCloudMap').options.refetchInterval).toBe(5000)
		expect(queryRequest('getPlan').options.refetchInterval).toBe(5000)
	})

	it('stops polling all three reads after Pause', async () => {
		await renderInPane(Subject, { resourceName: 'test-slam' })

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(queryRequest('getPosition').options.refetchInterval).toBe(false)
		expect(queryRequest('getPointCloudMap').options.refetchInterval).toBe(false)
		expect(queryRequest('getPlan').options.refetchInterval).toBe(false)
	})

	it('stops polling the point cloud, and only it, for a LOCALIZE_ONLY mapping mode', async () => {
		stageSlam({ mappingMode: slamApi.MappingMode.LOCALIZE_ONLY })

		await renderInPane(Subject, { resourceName: 'test-slam' })

		expect(queryRequest('getPointCloudMap').options.refetchInterval).toBe(false)
		expect(queryRequest('getPosition').options.refetchInterval).toBe(5000)
	})
})
