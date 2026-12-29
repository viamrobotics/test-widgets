import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { ArmClient, commonApi } from '@viamrobotics/sdk'
import { renderInPane } from '#lib/components/__tests__/fixtures/render-in-pane.js'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { tick } from 'svelte'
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

const POSITION_LABELS = ['X', 'Y', 'Z']

function renderWidget() {
	return render(Subject, { props: { partID: 'test-part', resourceName: 'test-arm' } })
}

function cellIn(container: HTMLElement, label: string) {
	return within(container).getByRole('group', { name: label })
}

function boxOf(label: string) {
	const box = screen.getByRole('group', { name: label }).closest('.readout')
	if (box === null) throw new Error(`${label} has no box`)
	return box.getBoundingClientRect()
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
		{ group: 'Position (mm)', label: 'X', text: /^312\.40\s*$/u },
		{ group: 'Position (mm)', label: 'Y', text: /^152\.50\s*$/u },
		{ group: 'Position (mm)', label: 'Z', text: /^420\.00\s*$/u },
		{ group: 'Orientation', label: 'OX', text: /^0\.00\s*$/u },
		{ group: 'Orientation', label: 'OY', text: /^0\.00\s*$/u },
		{ group: 'Orientation', label: 'OZ', text: /^1\.00\s*$/u },
		{ group: 'Orientation', label: 'θ', text: /^90\.00\s*°$/u },
	])('draws $label from the pose under $group', ({ group, label, text }) => {
		stageQuery(ArmClient, 'getEndPosition', { data: pose })
		renderWidget()

		expect(cellIn(screen.getByRole('group', { name: group }), label).textContent.trim()).toMatch(
			text
		)
	})

	it('reads - with no unit when the read fails', () => {
		stageQuery(ArmClient, 'getEndPosition', { error: new Error('arm unreachable') })
		renderWidget()

		expect(screen.getAllByText('-')).toHaveLength(7)
		expect(screen.queryByText('°')).toBeNull()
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
			screen.getByRole('button', { name: 'GetEndPosition: 1 error, show details' })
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

	it.each([
		{ label: 'X', value: '-1234.56' },
		{ label: 'Y', value: '-1234.56' },
		{ label: 'Z', value: '-1234.56' },
		{ label: 'OX', value: '-0.50' },
		{ label: 'OY', value: '-0.50' },
		{ label: 'OZ', value: '-1.00' },
		{ label: 'θ', value: '-179.99' },
	])('shows the $label value in full, with no ellipsis', async ({ label, value }) => {
		const { root } = await renderInPane(Subject, { resourceName: 'test-arm' })

		const text = within(cellIn(root, label)).getByText(value)
		expect(text.clientWidth, `${label} has a box`).toBeGreaterThan(0)
		expect(text.scrollWidth, label).toBeLessThanOrEqual(text.clientWidth)
	})
})

describe('Arm GetEndPosition widget layout', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it.each(POSITION_LABELS)('shows -412.75 whole in the %s cell at 302 px', async (label) => {
		stageQuery(ArmClient, 'getEndPosition', {
			data: new commonApi.Pose({ x: -412.75, y: -412.75, z: -412.75 }),
		})

		const { root } = await renderInPane(Subject, { resourceName: 'test-arm', width: 302 })

		const text = within(cellIn(root, label)).getByText('-412.75')
		expect(text.clientWidth, `${label} has a box`).toBeGreaterThan(0)
		expect(text.scrollWidth, label).toBeLessThanOrEqual(text.clientWidth)
	})

	it('puts θ on its own full-width row below 344 px', async () => {
		stageQuery(ArmClient, 'getEndPosition', { data: longestPose })

		await renderInPane(Subject, { resourceName: 'test-arm', width: 302 })

		expect(boxOf('OY').top).toBe(boxOf('OX').top)
		expect(boxOf('OZ').top).toBe(boxOf('OX').top)
		expect(boxOf('θ').top).toBeGreaterThan(boxOf('OX').bottom)
		expect(boxOf('θ').left).toBeCloseTo(boxOf('OX').left, 0)
		expect(boxOf('θ').right).toBeCloseTo(boxOf('OZ').right, 0)
	})

	it('puts all four orientation cells on one row from 344 px', async () => {
		stageQuery(ArmClient, 'getEndPosition', { data: longestPose })

		await renderInPane(Subject, { resourceName: 'test-arm', width: 344 })

		for (const label of ['OY', 'OZ', 'θ']) {
			expect(boxOf(label).top, label).toBe(boxOf('OX').top)
		}
	})

	it('changes no height when the first read arrives', async () => {
		const { root } = await renderInPane(Subject, { resourceName: 'test-arm', width: 302 })
		const before = root.getBoundingClientRect().height

		stageQuery(ArmClient, 'getEndPosition', { data: pose })
		await tick()

		expect(screen.getByRole('button', { name: 'Copy to clipboard' })).toBeInTheDocument()
		expect(root.getBoundingClientRect().height).toBe(before)
	})
})
