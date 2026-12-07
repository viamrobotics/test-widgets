import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { ArmClient, commonApi } from '@viamrobotics/sdk'
import { renderInPane } from '#lib/components/__tests__/fixtures/render-in-pane.js'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../GetEndPositionWidget.svelte'

const pose = new commonApi.Pose({ x: 312.4, y: 152.5, z: 420, oX: 0, oY: 0, oZ: 1, theta: 90 })

const longestPose = new commonApi.Pose({
	x: -1234.56,
	y: -1234.56,
	z: -1234.56,
	oX: -0.5,
	oY: -0.5,
	oZ: -1,
	theta: -179.99,
})

const ROW_LABELS = ['X', 'Y', 'Z', 'OX', 'OY', 'OZ', 'Theta']

function renderWidget() {
	return render(Subject, { props: { partID: 'test-part', resourceName: 'test-arm' } })
}

function positionGroup() {
	return within(screen.getByRole('group', { name: 'Current Position' }))
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Arm GetEndPosition widget', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it.each([
		{ label: 'X', text: /^312\.40\s*mm$/u },
		{ label: 'Y', text: /^152\.50\s*mm$/u },
		{ label: 'Z', text: /^420\.00\s*mm$/u },
		{ label: 'OX', text: /^0\.00\s*$/u },
		{ label: 'OY', text: /^0\.00\s*$/u },
		{ label: 'OZ', text: /^1\.00\s*$/u },
		{ label: 'Theta', text: /^90\.00\s*°$/u },
	])('draws $label from the pose with its unit', ({ label, text }) => {
		stageQuery(ArmClient, 'getEndPosition', { data: pose })
		renderWidget()

		expect(positionGroup().getByRole('group', { name: label }).textContent).toMatch(text)
	})

	it('reads - with no unit when the read fails', () => {
		stageQuery(ArmClient, 'getEndPosition', { error: new Error('arm unreachable') })
		renderWidget()

		const group = positionGroup()
		expect(group.getAllByText('-')).toHaveLength(7)
		expect(group.queryByText('mm')).toBeNull()
		expect(group.queryByText('°')).toBeNull()
	})

	it('draws the loading bar while the first read is in flight', () => {
		renderWidget()

		expect(screen.getByRole('progressbar')).toHaveAccessibleName('Loading')
	})

	it('draws no copy button when the read returns no pose', () => {
		stageQuery(ArmClient, 'getEndPosition', { error: new Error('arm unreachable') })
		renderWidget()

		expect(screen.queryByRole('button', { name: 'Copy to clipboard' })).toBeNull()
	})

	it('copies the pose as JSON with all seven fields', async () => {
		stageQuery(ArmClient, 'getEndPosition', { data: pose })
		const writeText = vi.spyOn(globalThis.navigator.clipboard, 'writeText')
		writeText.mockResolvedValue()
		renderWidget()

		await userEvent.click(screen.getByRole('button', { name: 'Copy to clipboard' }))

		expect(writeText).toHaveBeenCalledExactlyOnceWith(
			'{"x":312.4,"y":152.5,"z":420,"oX":0,"oY":0,"oZ":1,"theta":90}'
		)
	})

	it('polls getEndPosition every second by default', () => {
		stageQuery(ArmClient, 'getEndPosition', { data: pose })
		renderWidget()

		expect(queryRequest('getEndPosition').options.refetchInterval).toBe(1000)
		expect(screen.queryByText('Updates automatically')).not.toBeInTheDocument()
	})

	it('stops polling on Pause', async () => {
		stageQuery(ArmClient, 'getEndPosition', { data: pose })
		renderWidget()

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(queryRequest('getEndPosition').options.refetchInterval).toBe(false)
	})

	it('refetches getEndPosition on Refresh', async () => {
		stageQuery(ArmClient, 'getEndPosition', { data: pose })
		renderWidget()
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		const fetchesBefore = queryRequest('getEndPosition').fetches

		await userEvent.click(screen.getByRole('button', { name: 'Refresh' }))

		expect(queryRequest('getEndPosition').fetches).toBe(fetchesBefore + 1)
	})

	it('keeps a paused poll paused across a remount', async () => {
		stageQuery(ArmClient, 'getEndPosition', { data: pose })
		const first = renderWidget()
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		first.unmount()

		renderWidget()

		expect(queryRequest('getEndPosition').options.refetchInterval).toBe(false)
		expect(screen.getByText('Paused')).toBeInTheDocument()
	})

	it('shows the query error in the section indicator', () => {
		stageQuery(ArmClient, 'getEndPosition', { error: new Error('arm unreachable') })
		renderWidget()

		expect(
			screen.getByRole('button', { name: 'GetEndPosition: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})
})

describe('Arm GetEndPosition widget in a pane', () => {
	beforeEach(() => {
		localStorage.clear()
		stageQuery(ArmClient, 'getEndPosition', { data: longestPose })
	})

	it('does not scroll horizontally', async () => {
		const { pane, root } = await renderInPane(Subject, { resourceName: 'test-arm' })

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})

	it.each(ROW_LABELS)('shows the %s value in full, with no ellipsis', async (label) => {
		const { root } = await renderInPane(Subject, { resourceName: 'test-arm' })

		const row = within(root).getByRole('group', { name: label })
		expect(row.clientWidth, `${label} has a box`).toBeGreaterThan(0)
		expect(row.scrollWidth, label).toBeLessThanOrEqual(row.clientWidth)
	})
})
