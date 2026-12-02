import type { ResourceName } from '@viamrobotics/sdk'

import { describe, expect, it, vi } from 'vitest'

import { initialMotorLayout } from '../initial-motor-layout'
import { resourcePanes } from '../resource-pane'

vi.mock('#lib/common-widgets.js', () => import('./__fixtures__/no-common-widgets'))
vi.mock('#lib/resource-widgets.js', async () => {
	const { stubWidgetsForResource } = await import('./__fixtures__/stub-widgets-for-resource')
	return { widgetsForResource: stubWidgetsForResource }
})

const motor: ResourceName = {
	namespace: 'rdk',
	type: 'component',
	subtype: 'motor',
	name: 'motor-1',
}

const motorPane = (key: string) => {
	const found = resourcePanes(motor).find(({ data }) => data.key === key)
	if (!found) throw new Error(`No ${key} pane`)
	return found
}

const motorLayout = () => {
	const layout = initialMotorLayout(motor)
	if (layout?.type !== 'float' || layout.base?.type !== 'split') throw new Error('No float layout')
	return { layout, base: layout.base }
}

describe('initialMotorLayout', () => {
	it('opens the IsMoving window at its pane minimum', () => {
		const { layout } = motorLayout()

		expect(layout.floats.map(({ rect }) => rect)).toEqual([
			{ x: 24, y: 64, width: 338, height: 171 },
		])
	})

	it('floats IsMoving over the layout', () => {
		const { layout } = motorLayout()

		expect(layout.floats.map(({ content }) => content)).toEqual([motorPane('isMoving')])
	})

	it('puts QuickMove first in a row split at half', () => {
		const { base } = motorLayout()

		expect([base.direction, base.ratio, base.first]).toEqual(['row', 0.5, motorPane('quickMove')])
	})

	it('puts SetPower over the api stack in a column split at 0.4', () => {
		const { base } = motorLayout()

		expect(base.second).toMatchObject({
			type: 'split',
			direction: 'column',
			ratio: 0.4,
			first: motorPane('setPower'),
		})
	})

	it('stacks SetRPM active, then GoFor, then GoTo', () => {
		const { base } = motorLayout()

		expect(base.second).toMatchObject({
			second: {
				type: 'stack',
				activeId: motorPane('setRpm').id,
				panes: [motorPane('setRpm'), motorPane('goFor'), motorPane('goTo')],
			},
		})
	})

	it('prefixes every node id with the QuickMove pane id', () => {
		const { layout, base } = motorLayout()
		const quickMoveId = motorPane('quickMove').id

		expect([layout.id, base.id, layout.floats[0]?.id]).toEqual([
			`${quickMoveId}::float`,
			`${quickMoveId}::split`,
			`${quickMoveId}::window`,
		])
	})

	it('prefixes the api split and the stack ids with the QuickMove pane id', () => {
		const { base } = motorLayout()
		const quickMoveId = motorPane('quickMove').id

		expect(base.second).toMatchObject({
			id: `${quickMoveId}::api-split`,
			second: { id: `${quickMoveId}::stack` },
		})
	})

	it('returns undefined for a resource whose entry has none of the motor keys', () => {
		expect(initialMotorLayout({ ...motor, subtype: 'arm' })).toBeUndefined()
	})
})
