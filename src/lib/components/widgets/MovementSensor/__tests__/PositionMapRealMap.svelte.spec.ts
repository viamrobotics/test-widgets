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

async function renderLoadedMap() {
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

	const rendered = await renderInPane(Subject)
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

	it('draws the Follow, Center, and Satellite controls', async () => {
		await renderLoadedMap()

		expect(screen.getByRole('checkbox', { name: 'Follow' })).toBeEnabled()
		expect(screen.getByRole('group', { name: 'Latitude, longitude' })).toBeVisible()
		expect(screen.getByRole('checkbox', { name: 'Satellite' })).toBeVisible()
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

	it.each(['Lat', 'Lng'])(
		'holds %s back while Follow is on, focusable and described by the reason',
		async (label) => {
			await renderLoadedMap()
			const field = screen.getByLabelText<HTMLInputElement>(label)
			const valueOnceFollowRecenters = label === 'Lat' ? '40.5' : '-73.25'
			await expect.poll(() => field.value).toBe(valueOnceFollowRecenters)
			const before = field.value

			expect(field).not.toHaveAttribute('disabled')
			expect(field).toHaveAttribute('readonly')
			expect(field).toHaveAccessibleDescription(/Stop following the sensor to move the map\./u)

			await userEvent.click(field)
			expect(field).toHaveFocus()
			await userEvent.keyboard('7')

			expect(field.value).toBe(before)
		}
	)

	it('does not move the map when typing in a held-back field', async () => {
		await renderLoadedMap()
		const lat = screen.getByLabelText<HTMLInputElement>('Lat')
		const lng = screen.getByLabelText<HTMLInputElement>('Lng')
		await expect.poll(() => [lat.value, lng.value]).toEqual(['40.5', '-73.25'])
		const before = [lat.value, lng.value]

		await userEvent.type(lat, '12')
		await userEvent.type(lng, '12')

		expect([lat.value, lng.value]).toEqual(before)
	})

	it('frees Center once Follow is turned off', async () => {
		await renderLoadedMap()

		await userEvent.click(screen.getByRole('checkbox', { name: 'Follow' }))

		const lat = screen.getByLabelText('Lat')
		expect(lat).not.toHaveAttribute('readonly')
		expect(lat).not.toHaveAccessibleDescription(/Stop following/u)
	})
})
