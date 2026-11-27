import { render, screen, within } from '@testing-library/svelte'
import { userEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { resourcePanes } from '../resource-pane'
import Subject from '../resource-tree.svelte'

vi.mock('#lib/resource-widgets.js', async () => {
	const { stubWidgetsForResource } = await import('./__fixtures__/stub-widgets-for-resource')
	return { widgetsForResource: stubWidgetsForResource }
})

const resourceName = (name: string, subtype: string, type = 'component') => ({
	name,
	namespace: 'rdk',
	type,
	subtype,
})

const motor = resourceName('motor-1', 'motor')
const motion = resourceName('motion-1', 'motion', 'service')

const renderSubject = (selected?: string) =>
	render(Subject, { resources: [motor, motion], selected, onpick: vi.fn() })

describe('Resource tree', () => {
	it('names each branch toggle with its resource and the action it takes', async () => {
		const user = userEvent.setup()
		renderSubject()
		const motorRow = () => screen.getByRole('button', { name: 'motor-1' })
		expect(motorRow()).toHaveAttribute('aria-expanded', 'true')
		expect(screen.getByRole('button', { name: 'Collapse motion-1' })).toBeInTheDocument()

		await user.click(screen.getByRole('button', { name: 'Collapse motor-1' }))

		expect(motorRow()).toHaveAttribute('aria-expanded', 'false')
		expect(screen.getByRole('button', { name: 'Expand motor-1' })).toBeInTheDocument()
		expect(screen.getByRole('button', { name: 'Collapse motion-1' })).toBeInTheDocument()
	})

	it('draws the check indicator on the selected leaf row only', () => {
		const [quickMove] = resourcePanes(motor)
		renderSubject(quickMove?.id)
		const tree = within(screen.getByRole('tree', { name: 'Resources' }))

		const selected = tree.getByRole('treeitem', { name: 'QuickMove' })
		expect(selected).toHaveAttribute('aria-selected', 'true')
		expect(selected.querySelector('svg')).toBeVisible()

		const other = tree.getByRole('treeitem', { name: 'SetPower' })
		expect(other).toHaveAttribute('aria-selected', 'false')
		expect(other.querySelector('svg')).not.toBeVisible()
	})

	it('calls onpick with the pane of the leaf picked', async () => {
		const user = userEvent.setup()
		const onpick = vi.fn()
		render(Subject, { resources: [motor, motion], selected: undefined, onpick })

		await user.click(
			within(screen.getByRole('tree', { name: 'Resources' })).getByRole('treeitem', {
				name: 'SetPower',
			})
		)

		expect(onpick.mock.calls).toEqual([[resourcePanes(motor)[1]]])
	})
})
