import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { ArmClient, ArmJointPositions } from '@viamrobotics/sdk'
import { renderInPane } from '#lib/components/__tests__/fixtures/render-in-pane.js'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { tick } from 'svelte'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../GetJointPositionsWidget.svelte'

const JOINT_LABELS = ['Joint 0', 'Joint 1', 'Joint 2', 'Joint 3', 'Joint 4', 'Joint 5', 'Joint 6']

function stageValues(values: number[]) {
	stageQuery(ArmClient, 'getJointPositions', { data: new ArmJointPositions({ values }) })
}

function renderWidget() {
	return render(Subject, { props: { partID: 'test-part', resourceName: 'test-arm' } })
}

function positionsGroup() {
	return within(screen.getByRole('group', { name: 'Current Positions' }))
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Arm GetJointPositions widget', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it.each([
		{ label: 'Joint 0', text: /^10\.00\s*°$/u },
		{ label: 'Joint 1', text: /^20\.00\s*°$/u },
		{ label: 'Joint 2', text: /^30\.00\s*°$/u },
	])('draws $label in degrees from the query', ({ label, text }) => {
		stageValues([10, 20, 30])
		renderWidget()

		expect(positionsGroup().getByRole('group', { name: label }).textContent).toMatch(text)
	})

	it.each([
		{ label: 'Joint 0', text: /^0\.17\s*rad$/u },
		{ label: 'Joint 1', text: /^0\.35\s*rad$/u },
		{ label: 'Joint 2', text: /^0\.52\s*rad$/u },
	])('draws $label in radians after the unit toggle', async ({ label, text }) => {
		stageValues([10, 20, 30])
		renderWidget()

		await userEvent.click(screen.getByRole('radio', { name: 'Radians' }))

		expect(positionsGroup().getByRole('group', { name: label }).textContent).toMatch(text)
	})

	it('draws degrees again after the unit toggles back', async () => {
		stageValues([10, 20, 30])
		renderWidget()
		await userEvent.click(screen.getByRole('radio', { name: 'Radians' }))

		await userEvent.click(screen.getByRole('radio', { name: 'Degrees' }))

		expect(positionsGroup().getByRole('group', { name: 'Joint 0' }).textContent).toMatch(
			/^10\.00\s*°$/u
		)
	})

	it.each([
		{
			when: 'the list is empty',
			stage: () => {
				stageValues([])
			},
		},
		{ when: 'the first read is in flight', stage: () => undefined },
	])('draws only Joint 0 with no value while $when', ({ stage }) => {
		stage()
		renderWidget()

		expect(positionsGroup().getAllByRole('group')).toHaveLength(1)
		expect(positionsGroup().getByRole('group', { name: 'Joint 0' }).textContent.trim()).toBe('-')
		expect(screen.getByRole('radiogroup', { name: 'Angle unit' })).toBeInTheDocument()
		expect(screen.queryByRole('button', { name: 'Copy to clipboard' })).toBeNull()
	})

	it('draws the loading bar while the first read is in flight', () => {
		renderWidget()

		expect(screen.getByRole('progressbar')).toHaveAccessibleName('Loading')
	})

	it('keeps the first row and the unit toggle in place when the first reply arrives', async () => {
		await renderInPane(Subject, { resourceName: 'test-arm' })
		function boxes() {
			const row = screen.getByRole('group', { name: 'Joint 0' }).getBoundingClientRect()
			const toggle = screen.getByRole('radiogroup', { name: 'Angle unit' }).getBoundingClientRect()

			return { rowTop: row.top, toggleTop: toggle.top, toggleLeft: toggle.left }
		}

		const before = boxes()

		stageValues([10, 20, 30])
		await tick()

		expect(screen.getByRole('button', { name: 'Copy to clipboard' })).toBeInTheDocument()
		expect(boxes()).toEqual(before)
	})

	it('copies the positions in degrees', async () => {
		stageValues([10, 20, 30])
		const writeText = vi.spyOn(globalThis.navigator.clipboard, 'writeText')
		writeText.mockResolvedValue()
		renderWidget()

		await userEvent.click(screen.getByRole('button', { name: 'Copy to clipboard' }))

		expect(writeText).toHaveBeenCalledExactlyOnceWith('[10, 20, 30]')
	})

	it('copies the positions in radians when the toggle is on', async () => {
		stageValues([10, 20, 30])
		const writeText = vi.spyOn(globalThis.navigator.clipboard, 'writeText')
		writeText.mockResolvedValue()
		renderWidget()
		await userEvent.click(screen.getByRole('radio', { name: 'Radians' }))

		await userEvent.click(screen.getByRole('button', { name: 'Copy to clipboard' }))

		expect(writeText).toHaveBeenCalledExactlyOnceWith(
			'[0.17453292519943295, 0.3490658503988659, 0.5235987755982988]'
		)
	})

	it('shows the query error in the section indicator', () => {
		stageQuery(ArmClient, 'getJointPositions', { error: new Error('arm unreachable') })
		renderWidget()

		expect(
			screen.getByRole('button', { name: 'GetJointPositions: 1 error, show details' })
		).toBeInTheDocument()
	})

	it('polls getJointPositions every second by default', () => {
		stageValues([])
		renderWidget()

		expect(queryRequest('getJointPositions').options.refetchInterval).toBe(1000)
		expect(screen.queryByText('Updates automatically')).not.toBeInTheDocument()
	})

	it('stops polling on Pause', async () => {
		stageValues([1])
		renderWidget()

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(queryRequest('getJointPositions').options.refetchInterval).toBe(false)
	})

	it('refetches getJointPositions on Refresh', async () => {
		stageValues([1])
		renderWidget()
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		const fetchesBefore = queryRequest('getJointPositions').fetches

		await userEvent.click(screen.getByRole('button', { name: 'Refresh' }))

		expect(queryRequest('getJointPositions').fetches).toBe(fetchesBefore + 1)
	})

	it('keeps a paused poll paused across a remount', async () => {
		stageValues([1])
		const first = renderWidget()
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		first.unmount()

		renderWidget()

		expect(queryRequest('getJointPositions').options.refetchInterval).toBe(false)
		expect(screen.getByText('Paused')).toBeInTheDocument()
	})
})

describe('Arm GetJointPositions widget in a pane', () => {
	beforeEach(() => {
		localStorage.clear()
		stageValues([-1234.56, -179.99, -360, 359.99, -90, 0, 1234.56])
	})

	it.each(['Degrees', 'Radians'])('does not scroll horizontally in %s', async (unit) => {
		const { pane, root } = await renderInPane(Subject, { resourceName: 'test-arm' })

		await userEvent.click(screen.getByRole('radio', { name: unit }))

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})

	it.each(['Degrees', 'Radians'])('shows every value in full in %s', async (unit) => {
		const { root } = await renderInPane(Subject, { resourceName: 'test-arm' })

		await userEvent.click(screen.getByRole('radio', { name: unit }))

		for (const label of JOINT_LABELS) {
			const row = within(root).getByRole('group', { name: label })
			expect(row.clientWidth, `${label} has a box`).toBeGreaterThan(0)
			expect(row.scrollWidth, label).toBeLessThanOrEqual(row.clientWidth)
		}
	})

	it('keeps the unit toggle and the copy button inside the pane', async () => {
		const { pane } = await renderInPane(Subject, { resourceName: 'test-arm' })

		const paneRight = pane.getBoundingClientRect().right
		const toggle = screen.getByRole('radiogroup', { name: 'Angle unit' })
		const copy = screen.getByRole('button', { name: /copy/iu })
		expect(toggle.getBoundingClientRect().right).toBeLessThanOrEqual(paneRight)
		expect(copy.getBoundingClientRect().right).toBeLessThanOrEqual(paneRight)
	})
})
