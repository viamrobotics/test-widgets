import '../../../app.css'

import { render } from '@testing-library/svelte'
import { HEIGHT_BAND_PX } from '#lib/widget-size.js'
import { describe, expect, it, vi } from 'vitest'

import Subject from '../pane-playground.svelte'
import { resourcePanes } from '../resource-pane'
import { resourcePaneMinimum } from '../resource-pane-minimums'
import { machineResources } from './__fixtures__/machine-resources.svelte'

vi.mock('#lib/common-widgets.js', () => import('./__fixtures__/no-common-widgets'))
vi.mock('#lib/resource-widgets.js', async () => {
	const { stubWidgetsForResource } = await import('./__fixtures__/stub-widgets-for-resource')
	return { widgetsForResource: stubWidgetsForResource }
})

vi.mock('@viamrobotics/svelte-sdk', async (importOriginal) => {
	const { machineResources: resources } = await import('./__fixtures__/machine-resources.svelte')
	return {
		...(await importOriginal<typeof import('@viamrobotics/svelte-sdk')>()),
		useConnectionStatus: () => ({ current: 'connected' }),
		useResourceStatuses: () => ({ current: [] }),
		useMachineStatus: () => ({
			query: { isPending: false, error: null },
			get current() {
				return { resources: resources.current }
			},
		}),
	}
})

const FRAME_BORDERS = 2
const BODY_PADDING = 16

const headerHeight = (paneId: string) =>
	document.querySelector(`[data-pane-id="${paneId}"] [data-pane-header]`)?.getBoundingClientRect()
		.height

const renderMotorPane = async (key: string) => {
	render(Subject, { partID: 'part-1' })
	await document.fonts.ready
	const motor = machineResources.current.at(0)?.name
	const found = motor && resourcePanes(motor).find(({ data }) => data.key === key)
	if (!found) throw new Error(`No ${key} pane`)
	return found
}

describe('Pane header height', () => {
	it('matches the height the pane minimum reserves for a plain header', async () => {
		const setPower = await renderMotorPane('setPower')

		const reserved =
			resourcePaneMinimum(setPower.data, false).height -
			HEIGHT_BAND_PX.sm -
			BODY_PADDING -
			FRAME_BORDERS

		expect(headerHeight(setPower.id), `the 33 px plain header the pane minimum reserves`).toBe(
			reserved
		)
	})

	it('matches the height the pane minimum reserves for a header under a tab strip', async () => {
		const setRpm = await renderMotorPane('setRpm')

		const reserved =
			resourcePaneMinimum(setRpm.data, true).height -
			HEIGHT_BAND_PX.sm -
			BODY_PADDING -
			FRAME_BORDERS

		expect(headerHeight(setRpm.id), `the 44 px stacked header the pane minimum reserves`).toBe(
			reserved
		)
	})
})
