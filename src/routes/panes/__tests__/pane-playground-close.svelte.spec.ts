import { render, screen, waitFor, within } from '@testing-library/svelte'
import { userEvent } from '@testing-library/user-event'
import { tick } from 'svelte'
import { describe, expect, it, vi } from 'vitest'

import Subject from '../pane-playground.svelte'
import { paneHeader, resourceBranch } from './__fixtures__/pane-header'

vi.mock('#lib/resource-widgets.js', async () => {
	const { stubWidgetsForResource } = await import('./__fixtures__/stub-widgets-for-resource')
	return { widgetsForResource: stubWidgetsForResource }
})

vi.mock('@viamrobotics/svelte-sdk', async (importOriginal) => {
	const { machineResources } = await import('./__fixtures__/machine-resources.svelte')
	return {
		...(await importOriginal<typeof import('@viamrobotics/svelte-sdk')>()),
		useConnectionStatus: () => ({ current: 'connected' }),
		useResourceStatuses: () => ({ current: [] }),
		useMachineStatus: () => ({
			query: { isPending: false, error: null },
			get current() {
				return { resources: machineResources.current }
			},
		}),
	}
})

const renderSubject = () => render(Subject, { partID: 'part-1' })

const paneIds = () =>
	[...document.querySelectorAll<HTMLElement>('[data-pane-id]')].map((pane) => pane.dataset.paneId)

const closeEveryPane = async (user: ReturnType<typeof userEvent.setup>) => {
	let [first] = screen.queryAllByRole('button', { name: /^Close / })
	while (first) {
		await user.click(first)
		await tick()
		;[first] = screen.queryAllByRole('button', { name: /^Close / })
	}
}

const tabNames = () =>
	within(screen.getByRole('tablist', { name: 'Stacked panes' }))
		.getAllByRole('tab')
		.map((tab) => tab.textContent?.replaceAll(/\s+/gu, ' ').trim())

describe('Pane playground closing', () => {
	it('closes one pane of a floating stack and leaves the window and its other panes', async () => {
		const user = userEvent.setup()
		renderSubject()
		await user.click(screen.getByRole('button', { name: 'Move stack' }))
		await user.click(screen.getByRole('button', { name: /^Float/u }))
		await waitFor(() => {
			expect(
				paneHeader('rdk:component:motor/motor-1::setRpm').getByRole('button', {
					name: 'Dock motor-1 SetRPM',
				})
			).toBeVisible()
		})
		expect(tabNames()).toHaveLength(3)

		await user.click(
			paneHeader('rdk:component:motor/motor-1::setRpm').getByRole('button', {
				name: 'Close motor-1 SetRPM',
			})
		)

		await waitFor(() => {
			expect(tabNames()).toEqual(['motor-1 GoFor', 'motor-1 GoTo'])
		})
	})

	it('focuses the pane that takes the closed pane place', async () => {
		const user = userEvent.setup()
		renderSubject()

		await user.click(
			paneHeader('rdk:component:motor/motor-1::quickMove').getByRole('button', {
				name: 'Close motor-1 QuickMove',
			})
		)

		await waitFor(() => {
			expect(
				paneHeader('rdk:component:motor/motor-1::setPower').getByRole('button', {
					name: 'Move motor-1 SetPower',
				})
			).toHaveFocus()
		})
	})

	it('focuses the tree row of the last pane closed when no pane is left', async () => {
		const user = userEvent.setup()
		renderSubject()

		await closeEveryPane(user)

		await waitFor(() => {
			expect(resourceBranch('motor-1').getByRole('treeitem', { name: 'IsMoving' })).toHaveFocus()
		})
	})

	it('closes the only pane of a float window and leaves the docked panes', async () => {
		const user = userEvent.setup()
		renderSubject()

		await user.click(
			paneHeader('rdk:component:motor/motor-1::isMoving').getByRole('button', {
				name: 'Close motor-1 IsMoving',
			})
		)

		await waitFor(() => {
			expect(paneIds()).not.toContain('rdk:component:motor/motor-1::isMoving')
		})
		expect(paneIds(), 'the docked QuickMove pane stays').toContain(
			'rdk:component:motor/motor-1::quickMove'
		)
	})

	it('deselects the row of a closed pane', async () => {
		const user = userEvent.setup()
		renderSubject()
		const goFor = () => resourceBranch('motor-1').getByRole('treeitem', { name: 'GoFor' })
		await user.click(goFor())
		await tick()
		expect(goFor(), 'the GoFor row is selected by the pick').toHaveAttribute(
			'aria-selected',
			'true'
		)

		await user.click(
			paneHeader('rdk:component:motor/motor-1::goFor').getByRole('button', {
				name: 'Close motor-1 GoFor',
			})
		)

		await waitFor(() => {
			expect(goFor(), 'the GoFor row is deselected by the close').toHaveAttribute(
				'aria-selected',
				'false'
			)
		})
	})

	it('opens a closed pane again on a second pick of its row', async () => {
		const user = userEvent.setup()
		renderSubject()
		const goFor = () => resourceBranch('motor-1').getByRole('treeitem', { name: 'GoFor' })
		await user.click(goFor())
		await user.click(
			paneHeader('rdk:component:motor/motor-1::goFor').getByRole('button', {
				name: 'Close motor-1 GoFor',
			})
		)
		await waitFor(() => {
			expect(goFor(), 'the GoFor row is deselected by the close').toHaveAttribute(
				'aria-selected',
				'false'
			)
		})

		await user.click(goFor())

		await waitFor(() => {
			expect(
				paneHeader('rdk:component:motor/motor-1::goFor').getByRole('button', {
					name: 'Move motor-1 GoFor',
				}),
				'the second pick opens GoFor and focuses its move trigger'
			).toHaveFocus()
		})
	})

	it('deselects the row of a stacked pane that another tab hides', async () => {
		const user = userEvent.setup()
		renderSubject()
		const goFor = () => resourceBranch('motor-1').getByRole('treeitem', { name: 'GoFor' })
		await user.click(goFor())
		await tick()
		expect(goFor(), 'the GoFor row is selected by the pick').toHaveAttribute(
			'aria-selected',
			'true'
		)

		await user.click(screen.getByRole('tab', { name: /SetRPM/u }))

		await waitFor(() => {
			expect(goFor(), 'the SetRPM tab hides GoFor and deselects its row').toHaveAttribute(
				'aria-selected',
				'false'
			)
		})
	})

	it('shows a hidden stacked pane again on a pick of its row', async () => {
		const user = userEvent.setup()
		renderSubject()
		const goFor = () => resourceBranch('motor-1').getByRole('treeitem', { name: 'GoFor' })
		expect(
			screen.getByRole('tab', { name: /GoFor/u }),
			'GoFor starts hidden behind SetRPM'
		).toHaveAttribute('aria-selected', 'false')

		await user.click(goFor())

		await waitFor(() => {
			expect(
				screen.getByRole('tab', { name: /GoFor/u }),
				'the pick selects the GoFor tab'
			).toHaveAttribute('aria-selected', 'true')
		})
	})
})
