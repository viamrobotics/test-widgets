import type { ResourceWidget } from '#lib/resource-widget-types.js'

import { fireEvent, render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { commonApi, MovementSensorClient, MovementSensorProperties } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import {
	queryRequest,
	queryRequests,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { tick } from 'svelte'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import GetCompassHeadingWidget from '../GetCompassHeadingWidget.svelte'
import GetPositionWidget from '../GetPositionWidget.svelte'
import Subject from '../PositionMap.svelte'
import { stagePosition } from './fixtures/stage-position'

const { directionalMarkers, plainMarkers } = vi.hoisted(
	(): { directionalMarkers: DirectionalMarkerProps[]; plainMarkers: PlainMarkerProps[] } => ({
		directionalMarkers: [],
		plainMarkers: [],
	})
)

interface DirectionalMarkerProps {
	lat: number
	lng: number
	rotation: number
}

interface PlainMarkerProps {
	lat: number
	lng: number
}

function seed(properties: { positionSupported: boolean; compassHeadingSupported: boolean }) {
	stageQuery(MovementSensorClient, 'getProperties', {
		data: new MovementSensorProperties(properties),
	})

	stagePosition(new commonApi.GeoPoint({ latitude: 40.5, longitude: -73.25 }))
	stageQuery(MovementSensorClient, 'getCompassHeading', { data: 90 })
}

function renderMapAbove(widgets: ResourceWidget[]) {
	return render(InWidgetsProvider, {
		props: {
			component: [Subject, ...widgets],
			props: { partID: 'test-part', resourceName: 'test-movement-sensor' },
		},
	})
}

function pollIntervals(method: string) {
	return queryRequests()
		.filter((request) => request.method === method)
		.map((request) => request.options.refetchInterval)
}

function follow() {
	return screen.getByRole('checkbox', { name: 'Follow' })
}

vi.mock('@viamrobotics/prime-map', async () => {
	const [center, follow, map, satellite] = await Promise.all([
		import('./fixtures/CenterStub.svelte'),
		import('./fixtures/FollowStub.svelte'),
		import('./fixtures/MapStub.svelte'),
		import('./fixtures/SatelliteStub.svelte'),
	])

	return {
		CenterControls: center.default,
		FollowControls: follow.default,
		MapLibre: map.default,
		MapProviders: { googleMaps: 'google-maps' },
		SatelliteControls: satellite.default,
		DirectionalMarker: (_anchor: unknown, props: DirectionalMarkerProps) => {
			directionalMarkers.push(props)
		},
		MapLibreMarker: (_anchor: unknown, props: PlainMarkerProps) => {
			plainMarkers.push(props)
		},
		NavigationControls: () => undefined,
	}
})

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('MovementSensor PositionMap widget', () => {
	beforeEach(() => {
		localStorage.clear()
		directionalMarkers.length = 0
		plainMarkers.length = 0
	})

	it('reads getProperties once', async () => {
		seed({ positionSupported: true, compassHeadingSupported: true })
		await renderInPane(Subject)

		expect(queryRequest('getProperties').options.refetchInterval).toBe(false)
	})

	it('polls position and heading at 500 ms', async () => {
		seed({ positionSupported: true, compassHeadingSupported: true })
		await renderInPane(Subject)

		expect(queryRequest('getPosition').options).toEqual({ enabled: true, refetchInterval: 500 })
		expect(queryRequest('getCompassHeading').options).toEqual({
			enabled: true,
			refetchInterval: 500,
		})
	})

	it('runs no position timer of its own beside a GetPosition widget', () => {
		seed({ positionSupported: true, compassHeadingSupported: true })

		renderMapAbove([GetPositionWidget])

		expect(pollIntervals('getPosition'), 'the map, then the widget').toEqual([false, 1000])
	})

	it('runs no heading timer of its own beside a GetCompassHeading widget', () => {
		seed({ positionSupported: true, compassHeadingSupported: true })

		renderMapAbove([GetCompassHeadingWidget])

		expect(pollIntervals('getCompassHeading'), 'the map, then the widget').toEqual([false, 1000])
	})

	it('keeps its own heading timer beside a GetPosition widget alone', () => {
		seed({ positionSupported: true, compassHeadingSupported: true })

		renderMapAbove([GetPositionWidget])

		expect(pollIntervals('getCompassHeading')).toEqual([500])
	})

	it('reads no position while the GetPosition widget beside it is paused', async () => {
		seed({ positionSupported: true, compassHeadingSupported: true })
		renderMapAbove([GetPositionWidget])

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(pollIntervals('getPosition'), 'the map, then the widget').toEqual([false, false])
	})

	it('polls position at 500 ms again once the GetPosition widget unmounts', async () => {
		seed({ positionSupported: true, compassHeadingSupported: true })
		const { rerender } = renderMapAbove([GetPositionWidget])

		await rerender({ component: [Subject] })

		expect(pollIntervals('getPosition').at(0)).toBe(500)
	})

	it('draws the Map view folder panel inside the map region', async () => {
		seed({ positionSupported: true, compassHeadingSupported: true })
		await renderInPane(Subject)

		const panel = within(screen.getByRole('region', { name: 'Map' })).getByLabelText(
			'Map view panel'
		)

		expect(within(panel).getByRole('button', { name: 'Map view', expanded: true })).toBeVisible()
	})

	it('takes the section inner width at 4:3', async () => {
		seed({ positionSupported: true, compassHeadingSupported: false })
		await renderInPane(Subject)

		const region = screen.getByRole('region', { name: 'Map' })
		const section = region.closest('section')
		if (section === null) throw new Error('The map region is not inside a section')
		const style = getComputedStyle(section)
		const innerWidth =
			section.clientWidth -
			Number.parseFloat(style.paddingLeft) -
			Number.parseFloat(style.paddingRight)

		const rect = region.getBoundingClientRect()

		expect(rect.width, 'section inner width').toBeCloseTo(innerWidth, 0)
		expect(rect.height, 'a 4:3 region').toBeCloseTo((rect.width * 3) / 4, 0)
	})

	it('reads Not supported and draws no map when position is unsupported', async () => {
		seed({ positionSupported: false, compassHeadingSupported: false })
		await renderInPane(Subject)

		expect(screen.getByText('Not supported')).toBeInTheDocument()
		expect(screen.queryByRole('region', { name: 'Map' })).not.toBeInTheDocument()
	})

	it('disables both position queries when position is unsupported', async () => {
		seed({ positionSupported: false, compassHeadingSupported: false })
		await renderInPane(Subject)

		expect(queryRequest('getPosition').options.enabled).toBe(false)
		expect(queryRequest('getCompassHeading').options.enabled).toBe(false)
	})

	it('draws nothing while the properties are loading', async () => {
		await renderInPane(Subject)

		expect(screen.queryByRole('region', { name: 'Map' })).not.toBeInTheDocument()
		expect(screen.queryByText('Not supported')).not.toBeInTheDocument()
	})

	it('shows a failing GetProperties on the section indicator', async () => {
		stageQuery(MovementSensorClient, 'getProperties', {
			error: new Error('properties failed'),
		})

		await renderInPane(Subject)

		await fireEvent.focusIn(screen.getByRole('button', { name: 'Map: 1 error, copy to clipboard' }))

		expect(screen.getByText(/properties failed/u)).toBeInTheDocument()
	})

	it('shows a failing GetPosition on the section indicator', async () => {
		seed({ positionSupported: true, compassHeadingSupported: false })
		stageQuery(MovementSensorClient, 'getPosition', { error: new Error('position failed') })
		await renderInPane(Subject)

		await fireEvent.focusIn(screen.getByRole('button', { name: 'Map: 1 error, copy to clipboard' }))

		expect(screen.getByText(/position failed/u)).toBeInTheDocument()
	})

	it('sends no heading read for a compass-only sensor', async () => {
		seed({ positionSupported: false, compassHeadingSupported: true })
		await renderInPane(Subject)

		expect(queryRequest('getCompassHeading').options.enabled).toBe(false)
	})

	it('sends no heading read when position is supported and the heading is not', async () => {
		seed({ positionSupported: true, compassHeadingSupported: false })
		await renderInPane(Subject)

		expect(queryRequest('getCompassHeading').options.enabled).toBe(false)
	})

	it('draws a directional marker with the heading when one is read', async () => {
		seed({ positionSupported: true, compassHeadingSupported: true })
		await renderInPane(Subject)

		const marker = directionalMarkers.at(-1)
		expect([marker?.lat, marker?.lng, marker?.rotation]).toEqual([40.5, -73.25, 90])
		expect(plainMarkers).toHaveLength(0)
	})

	it('draws a plain marker without a heading', async () => {
		seed({ positionSupported: true, compassHeadingSupported: false })
		await renderInPane(Subject)

		const marker = plainMarkers.at(-1)
		expect([marker?.lat, marker?.lng]).toEqual([40.5, -73.25])
		expect(directionalMarkers).toHaveLength(0)
	})

	it('moves the marker when the position updates', async () => {
		seed({ positionSupported: true, compassHeadingSupported: false })
		await renderInPane(Subject)

		stagePosition(new commonApi.GeoPoint({ latitude: 41.5, longitude: -72.25 }))
		await tick()

		const marker = plainMarkers.at(-1)
		expect([marker?.lat, marker?.lng]).toEqual([41.5, -72.25])
	})

	it.each([
		['a latitude of 91', { latitude: 91, longitude: -73.25 }, 'data-lat'],
		['an infinite longitude', { latitude: 40.5, longitude: Number.POSITIVE_INFINITY }, 'data-lng'],
	])('draws no marker and hands Follow no point for %s', async (_name, coordinate, rejected) => {
		seed({ positionSupported: true, compassHeadingSupported: true })
		stagePosition(new commonApi.GeoPoint(coordinate))
		await renderInPane(Subject)

		expect(directionalMarkers).toHaveLength(0)
		expect(plainMarkers).toHaveLength(0)
		expect(follow()).not.toHaveAttribute(rejected)
	})

	it('hands Follow the position it reads', async () => {
		seed({ positionSupported: true, compassHeadingSupported: false })
		await renderInPane(Subject)

		expect(follow()).toHaveAttribute('data-lat', '40.5')
		expect(follow()).toHaveAttribute('data-lng', '-73.25')
	})

	it('keeps Follow on the map after the folder closes', async () => {
		seed({ positionSupported: true, compassHeadingSupported: false })
		await renderInPane(Subject)

		await userEvent.click(screen.getByRole('button', { name: 'Map view' }))

		expect(screen.queryByText('Center')).not.toBeInTheDocument()
		expect(screen.queryByText('Satellite')).not.toBeInTheDocument()
		expect(follow()).toBeVisible()
		expect(follow()).toBeChecked()
	})
})
