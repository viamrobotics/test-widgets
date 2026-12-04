import type { Component } from 'svelte'

import { MotorClient } from '@viamrobotics/sdk'
import { stageQuery } from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import GoForWidget from '../GoForView.svelte'
import GoToWidget from '../GoToView.svelte'
import MoveControl from '../MoveControl.svelte'
import QuickMoveWidget from '../QuickMoveWidget.svelte'
import SetPowerWidget from '../SetPowerWidget.svelte'
import SetRPMWidget from '../SetRpmWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

type MotorWidgetComponent = Component<{ partID: string; resourceName: string }>

const widgets: [name: string, widget: MotorWidgetComponent][] = [
	['QuickMove', QuickMoveWidget],
	['Move', MoveControl],
	['SetPower', SetPowerWidget],
	['SetRpm', SetRPMWidget],
	['GoFor', GoForWidget],
	['GoTo', GoToWidget],
]

describe('Motor widgets in a 320 px pane', () => {
	beforeEach(() => {
		stageQuery(MotorClient, 'getProperties', { data: { positionReporting: true } })
	})

	it.each(widgets)('%s does not scroll horizontally', async (_name, widget) => {
		const { pane, root } = await renderInPane(widget)

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
