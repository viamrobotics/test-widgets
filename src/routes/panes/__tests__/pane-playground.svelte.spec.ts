import { render, screen, waitFor, within } from '@testing-library/svelte'
import { userEvent } from '@testing-library/user-event'
import ResourceIcon from '#lib/components/ResourceIcon.svelte'
import { tick } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'

import Subject from '../pane-playground.svelte'
import { machineResources, resourceStatus } from './__fixtures__/machine-resources.svelte'
import { flatText, paneHeader, paneHeaderGlyph } from './__fixtures__/pane-header'
import { pickWidget, resourceRow, resourceWidgets } from './__fixtures__/pane-sidebar'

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
			query: {
				isPending: false,
				get error() {
					return resources.error
				},
			},
			get current() {
				return resources.isLoading ? undefined : { resources: resources.current }
			},
		}),
	}
})

const renderSubject = () => render(Subject, { partID: 'part-1' })

const pick = async (
	user: ReturnType<typeof userEvent.setup>,
	resourceName: string,
	title: string
) => {
	await pickWidget(user, resourceName, title)
	await tick()
}

afterEach(() => {
	machineResources.reset()
})

describe('Pane playground', () => {
	it("lays the first motor's widgets out as a split, a stack, and a float", () => {
		renderSubject()

		expect(screen.getAllByRole('separator', { name: 'Resize panes' })).toHaveLength(2)
		expect(
			paneHeader('rdk:component:motor/motor-1::quickMove').getByRole('heading', {
				name: 'motor-1 QuickMove',
			})
		).toBeVisible()

		const tabs = within(screen.getByRole('tablist', { name: 'Stacked panes' })).getAllByRole('tab')
		expect(tabs.map((tab) => flatText(tab))).toEqual([
			'motor-1 SetRPM',
			'motor-1 GoFor',
			'motor-1 GoTo',
		])

		const isMoving = paneHeader('rdk:component:motor/motor-1::isMoving')
		expect(isMoving.getByRole('button', { name: 'Dock motor-1 IsMoving' })).toBeVisible()
		expect(isMoving.getByRole('button', { name: 'Close motor-1 IsMoving' })).toBeVisible()
	})

	it('titles a control with a breadcrumb heading of the resource and its title', async () => {
		const user = userEvent.setup()
		renderSubject()
		await pick(user, 'arm-1', 'Jog')

		const quickMove = paneHeader('rdk:component:motor/motor-1::quickMove')
		const jog = paneHeader('rdk:component:arm/arm-1::jog')
		expect([flatText(quickMove.getByRole('heading')), flatText(jog.getByRole('heading'))]).toEqual([
			'motor-1 QuickMove',
			'arm-1 Jog',
		])
	})

	it("hosts a control's error indicator in its pane header, with no docs link", () => {
		renderSubject()

		const quickMove = paneHeader('rdk:component:motor/motor-1::quickMove')
		expect(quickMove.getByRole('button', { name: 'QuickMove: No errors' })).toBeInTheDocument()
		expect(quickMove.queryByRole('link', { name: /docs/u })).not.toBeInTheDocument()
	})

	it("hosts the method's docs link in an api pane header", () => {
		renderSubject()

		expect(
			paneHeader('rdk:component:motor/motor-1::setPower').getByRole('link', {
				name: 'SetPower docs',
			})
		).toBeVisible()
	})

	it("hosts the method's error indicator in an api pane header", () => {
		renderSubject()

		expect(
			paneHeader('rdk:component:motor/motor-1::setPower').getByRole('button', {
				name: 'SetPower: No errors',
			})
		).toBeInTheDocument()
	})

	it('titles an api pane with a breadcrumb heading of the resource and its method', async () => {
		const user = userEvent.setup()
		renderSubject()
		await pick(user, 'arm-1', 'GetEndPosition')

		const setPower = paneHeader('rdk:component:motor/motor-1::setPower')
		const getEndPosition = paneHeader('rdk:component:arm/arm-1::getEndPosition')
		expect([
			flatText(setPower.getByRole('heading')),
			flatText(getEndPosition.getByRole('heading')),
		]).toEqual(['motor-1 SetPower', 'arm-1 GetEndPosition'])
	})

	it('offers Move stack on a stacked pane header', () => {
		renderSubject()

		expect(
			paneHeader('rdk:component:motor/motor-1::setRpm').getByRole('button', { name: 'Move stack' })
		).toBeVisible()
	})

	it('shows a stacked pane picked from the sidebar and focuses its move trigger', async () => {
		const user = userEvent.setup()
		renderSubject()

		await pick(user, 'motor-1', 'GoFor')

		const goFor = paneHeader('rdk:component:motor/motor-1::goFor')
		expect(goFor.getByRole('button', { name: 'Move motor-1 GoFor' })).toHaveFocus()
		expect(screen.getByRole('tab', { name: /GoFor/u })).toHaveAttribute('aria-selected', 'true')
	})

	it('adds a pane for a pick that is not in the layout yet', async () => {
		const user = userEvent.setup()
		renderSubject()
		expect(
			document.querySelector('[data-pane-id="rdk:component:motor/motor-2::quickMove"]')
		).toBeNull()

		await pick(user, 'motor-2', 'QuickMove')

		expect(
			paneHeader('rdk:component:motor/motor-2::quickMove').getByRole('button', {
				name: 'Move motor-2 QuickMove',
			})
		).toHaveFocus()
	})

	it('raises the float window of a pane that is already floating when it is picked', async () => {
		const user = userEvent.setup()
		renderSubject()
		await user.click(screen.getByRole('button', { name: 'Move stack' }))
		await user.click(screen.getByRole('button', { name: /^Float/u }))
		const windowOf = (paneId: string) => {
			const found = document
				.querySelector(`[data-pane-id="${paneId}"]`)
				?.closest('[data-float-entry]')
			if (!(found instanceof HTMLElement)) throw new Error(`No window for ${paneId}`)
			return found
		}
		await waitFor(() => {
			expect(windowOf('rdk:component:motor/motor-1::setRpm')).toBeVisible()
		})
		const isMoving = windowOf('rdk:component:motor/motor-1::isMoving')
		const stack = windowOf('rdk:component:motor/motor-1::setRpm')
		expect(
			Number(getComputedStyle(isMoving).zIndex),
			'the stack floated last, so it is on top'
		).toBeLessThan(Number(getComputedStyle(stack).zIndex))

		await pick(user, 'motor-1', 'IsMoving')

		expect(
			Number(getComputedStyle(isMoving).zIndex),
			'the pick raised IsMoving over the stack'
		).toBeGreaterThan(Number(getComputedStyle(stack).zIndex))
	})

	it('lists a row for each resource that has widgets and none for one that has not', () => {
		renderSubject()

		const rows = screen
			.getByRole('navigation', { name: 'Resources' })
			.querySelectorAll('button[aria-expanded]')
		expect([...rows].map((row) => flatText(row))).toEqual([
			'arm-1 arm',
			'motor-1 motor',
			'motor-2 motor',
			'motion-1 motion',
		])
	})

	it("lists the opening motor's widgets under Controls and Methods", () => {
		renderSubject()
		const titles = (list: string) =>
			within(resourceWidgets('motor-1').getByRole('list', { name: list }))
				.getAllByRole('button')
				.map((row) => flatText(row))

		expect(resourceRow('motor-1')).toHaveAttribute('aria-expanded', 'true')
		expect(titles('Controls')).toEqual(['QuickMove'])
		expect(titles('Methods')).toEqual(['SetPower', 'SetRPM', 'GoFor', 'GoTo', 'IsMoving'])
	})

	it('moves the widget list to the resource picked in the sidebar', async () => {
		const user = userEvent.setup()
		renderSubject()

		await user.click(resourceRow('arm-1'))

		expect(screen.queryByRole('group', { name: 'motor-1 widgets' })).toBeNull()
		expect(resourceWidgets('arm-1').getByRole('button', { name: 'Jog' })).toBeVisible()
	})

	it.each([
		['motion-1', 'Move', 'rdk:service:motion/motion-1::move', 'service'],
		['motor-1', 'QuickMove', 'rdk:component:motor/motor-1::quickMove', 'component'],
	])('draws the %s %s header with the %s glyph', async (resourceName, title, paneId, type) => {
		const user = userEvent.setup()
		const { container } = render(ResourceIcon, { type })
		renderSubject()

		await pick(user, resourceName, title)

		expect(paneHeaderGlyph(paneId)).toBe(container.querySelector('path')?.getAttribute('d'))
	})

	it('says the machine resources could not be loaded', () => {
		machineResources.error = new Error('unreachable')

		renderSubject()

		expect(screen.getByText(/unreachable/u)).toBeVisible()
	})

	it('says the resources are loading before the machine status arrives', () => {
		machineResources.isLoading = true

		renderSubject()

		expect(screen.getByText('Loading resources...')).toBeVisible()
	})

	it('says so when the machine has no resources', () => {
		machineResources.current = []

		renderSubject()

		expect(screen.getByText('No resources on this machine.')).toBeVisible()
	})

	it('says there are no panes when the first resource has no widgets', () => {
		machineResources.current = [resourceStatus('base-1', 'base')]

		renderSubject()

		expect(screen.getByText("No panes. Pick one of a resource's widgets to add one.")).toBeVisible()
	})

	it('opens the first pane of a first resource that is not a motor', () => {
		machineResources.current = [
			resourceStatus('arm-1', 'arm'),
			resourceStatus('motion-1', 'motion', 'service'),
		]

		renderSubject()

		expect(flatText(paneHeader('rdk:component:arm/arm-1::jog').getByRole('heading'))).toBe(
			'arm-1 Jog'
		)
	})
})
