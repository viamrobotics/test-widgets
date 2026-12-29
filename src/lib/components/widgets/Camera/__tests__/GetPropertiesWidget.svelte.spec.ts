import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { cameraApi, CameraClient } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import Subject from '../GetPropertiesWidget.svelte'
import Host from './fixtures/GetWidgetHost.svelte'

const fullResponse: PropertiesInit = {
	supportsPcd: true,
	frameRate: 30,
	mimeTypes: ['image/jpeg', 'image/png'],
	intrinsicParameters: {
		widthPx: 1280,
		heightPx: 720,
		focalXPx: 910.5,
		focalYPx: 910.2,
		centerXPx: 640,
		centerYPx: 360,
	},
	distortionParameters: { model: 'brown_conrady', parameters: [-0.281, 0.074] },
}

type PropertiesInit = ConstructorParameters<typeof cameraApi.GetPropertiesResponse>[0]

function stageProperties(init: PropertiesInit) {
	stageQuery(CameraClient, 'getProperties', {
		data: new cameraApi.GetPropertiesResponse(init),
	})
}

function stageFailure() {
	stageQuery(CameraClient, 'getProperties', { error: new Error('no camera') })
}

function group(name: string) {
	return within(screen.getByRole('group', { name }))
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Camera GetProperties widget', () => {
	it.each([
		{ readout: 'Point cloud', text: 'Supported' },
		{ readout: 'Frame rate', text: '30' },
		{ readout: 'Frame rate', text: 'fps' },
		{ readout: 'Intrinsics', text: '1280' },
		{ readout: 'Intrinsics', text: '910.5' },
		{ readout: 'Distortion model', text: 'brown_conrady' },
		{ readout: 'Radial K1', text: '-0.281' },
		{ readout: 'Radial K2', text: '0.074' },
	])('reads $text in the $readout group of a full response', ({ readout, text }) => {
		stageProperties(fullResponse)

		render(Host, { props: { widget: Subject } })

		expect(group(readout).getByText(text)).toBeInTheDocument()
	})

	it('lists the MIME types of a full response', () => {
		stageProperties(fullResponse)

		render(Host, { props: { widget: Subject } })

		expect(screen.getByText('MIME types: image/jpeg, image/png')).toBeInTheDocument()
	})

	it('draws the px unit beside each of the six intrinsics', () => {
		stageProperties(fullResponse)

		render(Host, { props: { widget: Subject } })

		expect(group('Intrinsics').getAllByText('px')).toHaveLength(6)
	})

	it('reads Not supported for a camera without point cloud support', () => {
		stageProperties({ supportsPcd: false, mimeTypes: [] })

		render(Host, { props: { widget: Subject } })

		expect(group('Point cloud').getByText('Not supported')).toBeInTheDocument()
	})

	it.each([
		{ readout: 'Point cloud', count: 1 },
		{ readout: 'Frame rate', count: 1 },
		{ readout: 'Intrinsics', count: 6 },
		{ readout: 'Distortion model', count: 1 },
		{ readout: 'Parameters', count: 1 },
	])('reads - $count time(s) in the $readout group without a response', ({ readout, count }) => {
		stageFailure()
		render(Host, { props: { widget: Subject } })

		expect(group(readout).getAllByText('-')).toHaveLength(count)
	})

	it('reads - for the MIME types without a response', () => {
		stageFailure()
		render(Host, { props: { widget: Subject } })

		expect(screen.getByText('MIME types: -')).toBeInTheDocument()
	})

	it('draws no fps or px unit beside a missing value', () => {
		stageFailure()
		render(Host, { props: { widget: Subject } })

		expect([screen.queryByText('fps'), screen.queryByText('px')]).toEqual([null, null])
	})

	it('reads - for a MIME type list that is empty', () => {
		stageProperties({ ...fullResponse, mimeTypes: [] })

		render(Host, { props: { widget: Subject } })

		expect(screen.getByText('MIME types: -')).toBeInTheDocument()
	})

	it('reads - for a distortion model that is empty', () => {
		stageProperties({ ...fullResponse, distortionParameters: { model: '', parameters: [0.5] } })

		render(Host, { props: { widget: Subject } })

		expect(group('Distortion model').getByText('-')).toBeInTheDocument()
	})

	it.each([
		{ model: 'brown_conrady', name: 'Tangential P1' },
		{ model: 'inverse_brown_conrady', name: 'Tangential P1' },
		{ model: 'brown_conrady_k6', name: 'Radial K4' },
		{ model: 'other', name: 'Parameter 4' },
	])('names the fourth $model parameter $name', ({ model, name }) => {
		stageProperties({
			...fullResponse,
			distortionParameters: { model, parameters: [0.1, 0.2, 0.3, 0.4] },
		})

		render(Host, { props: { widget: Subject } })

		expect(group(name).getByText('0.4')).toBeInTheDocument()
	})

	it('reads one - for a distortion with no parameters', () => {
		stageProperties({
			...fullResponse,
			distortionParameters: { model: 'brown_conrady', parameters: [] },
		})

		render(Host, { props: { widget: Subject } })

		expect(group('Parameters').getAllByText('-')).toHaveLength(1)
	})

	it('reads 0 for the intrinsics a camera leaves unset', () => {
		stageProperties({ ...fullResponse, intrinsicParameters: { widthPx: 640 } })

		render(Host, { props: { widget: Subject } })

		expect([
			group('Intrinsics').getAllByText('640').length,
			group('Intrinsics').getAllByText('0').length,
		]).toEqual([1, 5])
	})

	it('reads getProperties once, without polling', () => {
		stageProperties(fullResponse)
		render(Host, { props: { widget: Subject } })

		expect(queryRequest('getProperties').options.refetchInterval).toBe(false)
	})

	it('reads getProperties again on Refresh', async () => {
		stageProperties(fullResponse)
		render(Host, { props: { widget: Subject } })
		const fetchesBefore = queryRequest('getProperties').fetches

		await userEvent.click(screen.getByRole('button', { name: 'Refresh properties' }))

		expect(queryRequest('getProperties').fetches).toBe(fetchesBefore + 1)
	})

	it('keeps the widget within 320 px', async () => {
		stageProperties({ supportsPcd: true, mimeTypes: ['image/jpeg'] })

		render(Host, { props: { widget: Subject } })
		await document.fonts.ready

		const pane = screen.getByTestId('pane')
		expect(pane.scrollWidth, 'pane content').toBeLessThanOrEqual(pane.clientWidth)
	})
})
