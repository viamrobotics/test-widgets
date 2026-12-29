import { screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { commonApi, MovementSensorClient, MovementSensorProperties } from '@viamrobotics/sdk'
import { stageQuery } from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { Map as MapLibreMap, NavigationControl } from 'maplibre-gl'
import { tick } from 'svelte'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../PositionMap.svelte'
import { stagePosition } from './fixtures/stage-position'

async function renderLoadedMap(options: { width?: number } = {}) {
	const controlAdded = Promise.withResolvers<void>()
	const addControl = MapLibreMap.prototype.addControl
	vi.spyOn(MapLibreMap.prototype, 'addControl').mockImplementation(function (
		this: MapLibreMap,
		control,
		position
	) {
		const added = addControl.call(this, control, position)
		if (control instanceof NavigationControl) controlAdded.resolve()
		return added
	})

	const rendered = await renderInPane(Subject, options)
	await controlAdded.promise
	await tick()
	screen.getByRole('button', { name: 'Zoom in' })
	return rendered
}

function marker(container: HTMLElement) {
	return container.querySelector('.maplibregl-marker')
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('MovementSensor PositionMap on the real map', () => {
	beforeEach(() => {
		stageQuery(MovementSensorClient, 'getProperties', {
			data: new MovementSensorProperties({
				positionSupported: true,
				compassHeadingSupported: false,
			}),
		})

		stagePosition(new commonApi.GeoPoint({ latitude: 40.5, longitude: -73.25 }))
	})

	it('draws the zoom buttons and no compass', async () => {
		await renderLoadedMap()

		expect(screen.getByRole('button', { name: 'Zoom in' })).toBeVisible()
		expect(screen.getByRole('button', { name: 'Zoom out' })).toBeVisible()
		expect(screen.queryByRole('button', { name: /north/iu })).not.toBeInTheDocument()
	})

	it('puts the zoom buttons in the top left of the map', async () => {
		await renderLoadedMap()

		const [widgetRegion] = screen.getAllByRole('region', { name: 'Map' })
		if (widgetRegion === undefined) throw new Error('The widget drew no map region')
		const region = widgetRegion.getBoundingClientRect()
		const zoomIn = screen.getByRole('button', { name: 'Zoom in' }).getBoundingClientRect()

		expect(zoomIn.left + zoomIn.width / 2, 'zoom in center x').toBeLessThan(
			region.left + region.width / 2
		)

		expect(zoomIn.top + zoomIn.height / 2, 'zoom in center y').toBeLessThan(
			region.top + region.height / 2
		)
	})

	it('draws the Follow and Satellite controls', async () => {
		await renderLoadedMap()

		expect(screen.getByRole('checkbox', { name: 'Follow' })).toBeEnabled()
		expect(screen.getByRole('checkbox', { name: 'Satellite' })).toBeVisible()
	})

	it('closes the panel to a Map view button that takes focus', async () => {
		await renderLoadedMap()

		await userEvent.click(screen.getByRole('button', { name: 'Close map view panel' }))

		expect(screen.queryByRole('checkbox', { name: 'Follow' })).not.toBeInTheDocument()
		expect(screen.queryByRole('checkbox', { name: 'Satellite' })).not.toBeInTheDocument()
		await expect.poll(() => document.activeElement?.getAttribute('aria-label')).toBe('Map view')
	})

	it('reopens the panel and focuses its close button', async () => {
		await renderLoadedMap()
		await userEvent.click(screen.getByRole('button', { name: 'Close map view panel' }))

		await userEvent.click(screen.getByRole('button', { name: 'Map view' }))

		expect(screen.getByRole('checkbox', { name: 'Satellite' })).toBeVisible()
		expect(screen.queryByRole('button', { name: 'Map view' })).not.toBeInTheDocument()
		expect(screen.getByRole('button', { name: 'Close map view panel' })).toHaveFocus()
	})

	it('keeps following the sensor while the panel is closed', async () => {
		const setCenter = vi.spyOn(MapLibreMap.prototype, 'setCenter')
		await renderLoadedMap()
		await userEvent.click(screen.getByRole('button', { name: 'Close map view panel' }))

		stagePosition(new commonApi.GeoPoint({ latitude: 41.5, longitude: -72.25 }))

		await expect.poll(() => setCenter.mock.lastCall?.[0]).toEqual([-72.25, 41.5])
	})

	it('ends the open panel short of the center of a 302 px map', async () => {
		await renderLoadedMap({ width: 302 })
		const [widgetRegion] = screen.getAllByRole('region', { name: 'Map' })
		if (widgetRegion === undefined) throw new Error('The widget drew no map region')

		const region = widgetRegion.getBoundingClientRect()
		const panel = screen.getByRole('group', { name: 'Map view panel' }).getBoundingClientRect()

		expect(region.width, 'map no wider than the 302 px floor').toBeLessThanOrEqual(302)
		expect(panel.left, 'panel starts right of the map center').toBeGreaterThan(
			region.left + region.width / 2
		)
	})

	it('draws a marker at the position', async () => {
		const { container } = await renderLoadedMap()

		expect(marker(container)).not.toBeNull()
	})

	it.each([
		['a latitude of 91', { latitude: 91, longitude: -73.25 }],
		['an infinite longitude', { latitude: 40.5, longitude: Number.POSITIVE_INFINITY }],
	])('draws no marker and leaves Follow disabled for %s', async (_name, coordinate) => {
		stagePosition(new commonApi.GeoPoint(coordinate))

		const { container } = await renderLoadedMap()

		expect(marker(container)).toBeNull()
		expect(screen.getByRole('checkbox', { name: 'Follow' })).toBeDisabled()
	})
})
