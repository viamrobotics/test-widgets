import type { PaneNode } from '@viamrobotics/prime-panes'
import type { ResourceName } from '@viamrobotics/sdk'
import type { WidgetSize } from '#lib/widget-size.js'

import { describe, expect, it, vi } from 'vitest'

import {
	type ResourcePane,
	resourcePaneAPI,
	resourcePaneLabel,
	resourcePaneMethod,
	resourcePanes,
} from '../resource-pane'
import { resourcePaneBodyMaxWidth, resourcePaneMinimum } from '../resource-pane-minimums'

const arm = resource('arm', 'arm-1')

const motor = resource('motor', 'motor-1')

const button = resource('button', 'button-1')

const mlModel: ResourceName = {
	namespace: 'rdk',
	type: 'service',
	subtype: 'mlmodel',
	name: 'model-1',
}

const bands: [size: 'md' | 'lg', widthPx: number][] = [
	['md', 291],
	['lg', 531],
]

function resource(subtype: string, name: string): ResourceName {
	return {
		namespace: 'rdk',
		type: 'component',
		subtype,
		name,
	}
}

function paneFor(named: ResourceName, key: string): PaneNode<ResourcePane> {
	const found = resourcePanes(named).find(({ data }) => data.key === key)
	if (!found) throw new Error(`No ${key} pane`)
	return found
}

function resized(key: string, size: WidgetSize): ResourcePane {
	const { data } = paneFor(arm, key)
	return { ...data, definition: { ...data.definition, size } }
}

vi.mock('#lib/common-widgets.js', () => import('./fixtures/stub-common-widgets'))

vi.mock('#lib/resource-widgets.js', async () => {
	const { stubWidgetsForResource } = await import('./fixtures/stub-widgets-for-resource')
	return { widgetsForResource: stubWidgetsForResource }
})

describe('resourcePanes', () => {
	it("makes one pane per widget in the entry's order, then the common ones, with the resource and key in its id", () => {
		expect(resourcePanes(motor).map(({ id }) => id)).toEqual([
			'rdk:component:motor/motor-1::quickMove',
			'rdk:component:motor/motor-1::setPower',
			'rdk:component:motor/motor-1::setRpm',
			'rdk:component:motor/motor-1::goFor',
			'rdk:component:motor/motor-1::goTo',
			'rdk:component:motor/motor-1::isMoving',
			'rdk:component:motor/motor-1::doCommand',
			'rdk:component:motor/motor-1::getStatus',
		])
	})

	it('titles a pane from its key, with the host label for a listed key', () => {
		const titles = resourcePanes(motor).map(({ data }) => data.title)
		expect(titles).toEqual([
			'QuickMove',
			'SetPower',
			'SetRPM',
			'GoFor',
			'GoTo',
			'IsMoving',
			'DoCommand',
			'GetStatus',
		])
	})

	it('makes only the common panes for a resource without an entry', () => {
		expect(resourcePanes(button).map(({ data }) => data.key)).toEqual(['doCommand', 'getStatus'])
	})

	it('makes no common panes for a resource whose client answers neither common method', () => {
		expect(resourcePanes(mlModel)).toEqual([])
	})

	it('gives two resources of different APIs sharing a name distinct pane ids', () => {
		const ids = [resource('arm', 'shared'), resource('motor', 'shared')].map(
			(sharing) => resourcePanes(sharing)[0]?.id
		)

		expect(ids).toEqual(['rdk:component:arm/shared::jog', 'rdk:component:motor/shared::quickMove'])
	})
})

describe('resourcePaneAPI', () => {
	it('names the resource API of a pane', () => {
		expect(resourcePaneAPI(paneFor(motor, 'quickMove').data)).toBe('rdk:component:motor')
	})

	it('is undefined for a resource the table does not know', () => {
		const unknown = { ...paneFor(arm, 'jog').data, resource: resource('unknown', 'unknown-1') }

		expect(resourcePaneAPI(unknown)).toBeUndefined()
	})
})

describe('resourcePaneMethod and resourcePaneLabel', () => {
	it.each([
		['getEndPosition', 'GetEndPosition'],
		['jog', undefined],
	])('gives the %s pane the method %s', (key, method) => {
		expect(resourcePaneMethod(paneFor(arm, key).data)).toBe(method)
	})

	it('labels a pane with its resource and title', () => {
		expect(resourcePaneLabel(paneFor(motor, 'setRpm').data)).toBe('motor-1 SetRPM')
	})
})

describe('resourcePaneMinimum', () => {
	it('adds the body padding and the frame to the width class floor and the height band', () => {
		expect(resourcePaneMinimum(paneFor(arm, 'jog').data)).toEqual({ width: 338, height: 171 })
	})

	it('measures the stacked header, which holds the tab strip, taller than the plain one', () => {
		expect(resourcePaneMinimum(paneFor(arm, 'jog').data, true)).toEqual({
			width: 338,
			height: 182,
		})
	})

	it.each(bands)('measures the %s band at %i px tall', (height, expected) => {
		const size: WidgetSize = { width: { min: 'xs', max: 'fill' }, height }

		expect(resourcePaneMinimum(resized('jog', size)).height).toBe(expected)
	})

	it('floors an xl widget at the lg band', () => {
		const tall = resized('jog', { width: { min: '2xl', max: '4xl' }, height: 'xl' })

		expect([resourcePaneMinimum(tall), resourcePaneMinimum(tall, true)]).toEqual([
			{ width: 690, height: 531 },
			{ width: 690, height: 542 },
		])
	})
})

describe('resourcePaneBodyMaxWidth', () => {
	it('leaves a fill widget unbounded in width', () => {
		expect(resourcePaneBodyMaxWidth(paneFor(arm, 'jog').data)).toBeUndefined()
	})

	it('bounds a widget at its max class', () => {
		const bounded = resized('jog', { width: { min: '2xl', max: '4xl' }, height: 'xl' })

		expect(resourcePaneBodyMaxWidth(bounded)).toBe(896)
	})
})
