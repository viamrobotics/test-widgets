import { render, within } from '@testing-library/svelte'
import {
	type FieldRow,
	holdsOneLine,
	MARGIN_FLOOR_PX,
	nameFieldRow,
	queryFieldRows,
} from '#lib/components/__tests__/fixtures/margin-floor.js'
import {
	resourceStatus,
	stageQuery,
	stageResourceStatuses,
	stageRobotQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import type { ResourceWidgetDefinition, ResourceWidgetsEntry } from '../resource-widget-types.ts'

import { commonWidgets } from '../common-widgets.ts'
import { ResourceTriplets } from '../resource-triplet.ts'
import { resourceWidgets } from '../resource-widgets.ts'
import { WIDTH_CLASS_PX } from '../widget-size.ts'
import {
	loadFrames,
	ReadsClient,
	resourceFixtures,
	type ResourceReads,
	type RobotReads,
	widgetDataOverrides,
	widgetRobotOverrides,
} from './fixtures/class-floor-widgets.ts'
import ClassFloorFrame from './fixtures/ClassFloorFrame.svelte'

const partId = 'part-1'

const BOX_TEST_ID = 'class-floor-box'

const HEIGHT_CEILING_PX = { sm: 120, md: 240, lg: 480, xl: Number.POSITIVE_INFINITY }

const HEIGHT_FLOOR_PX = { sm: 0, md: 120, lg: 240, xl: 480 }

const LINUX_TEXT_HEIGHT_SLACK_PX = 8

const BREAK_PRECISION_PX = 0.125

const resourceEntries: [key: string, entry: ResourceWidgetsEntry][] =
	Object.entries(resourceWidgets)

const cameraHostingCommonWidgets = ResourceTriplets.Camera

const classFloorCases = collectClassFloorCases()

interface ClassFloorCase {
	triplet: string
	key: string
	definition: ResourceWidgetDefinition
}

function collectClassFloorCases() {
	const cases: ClassFloorCase[] = []
	for (const [triplet, entry] of resourceEntries) {
		for (const [key, definition] of Object.entries(entry.widgets)) {
			cases.push({ triplet, key, definition })
		}
	}
	for (const [key, definition] of Object.entries(commonWidgets.widgets)) {
		cases.push({ triplet: cameraHostingCommonWidgets, key, definition })
	}
	return cases
}

function fixtureFor(triplet: string) {
	const fixture = resourceFixtures[triplet]
	if (!fixture) throw new Error(`No resource fixture for ${triplet}`)
	return fixture
}

function dataFor({ triplet, key }: ClassFloorCase): ResourceReads {
	return (widgetDataOverrides[`${triplet}.${key}`] ?? fixtureFor(triplet).data)()
}

function robotDataFor({ triplet, key }: ClassFloorCase): RobotReads {
	return (widgetRobotOverrides[`${triplet}.${key}`] ?? fixtureFor(triplet).robot ?? (() => ({})))()
}

function stageReads(testCase: ClassFloorCase) {
	for (const [method, value] of Object.entries(dataFor(testCase))) {
		stageQuery(ReadsClient, method, { data: value })
	}

	const { frameSystemConfig, getPose } = robotDataFor(testCase)
	if (frameSystemConfig) stageRobotQuery('frameSystemConfig', { data: frameSystemConfig })
	if (getPose) stageRobotQuery('getPose', { data: getPose })
}

function stageFailedReads(testCase: ClassFloorCase) {
	const error = new Error('read failed')
	for (const method of Object.keys(dataFor(testCase))) {
		stageQuery(ReadsClient, method, { error })
	}

	const { frameSystemConfig, getPose } = robotDataFor(testCase)
	if (frameSystemConfig) stageRobotQuery('frameSystemConfig', { error })
	if (getPose) stageRobotQuery('getPose', { error })
}

async function renderAt(testCase: ClassFloorCase, width: number) {
	await document.fonts.ready
	const { container } = render(ClassFloorFrame, {
		component: testCase.definition.component,
		partID: partId,
		resourceName: fixtureFor(testCase.triplet).resourceName,
		width,
	})

	return within(container).getByTestId(BOX_TEST_ID)
}

function nextFrame() {
	return new Promise<void>((resolve) => {
		requestAnimationFrame(() => {
			requestAnimationFrame(() => {
				resolve()
			})
		})
	})
}

async function holdsAt(box: HTMLElement, row: FieldRow, width: number) {
	box.style.width = `${String(width)}px`
	await nextFrame()
	return holdsOneLine(row)
}

/** The narrowest width in `[narrow, wide]` at which `row` holds one line, given it holds at `wide`. */
async function findBreak(box: HTMLElement, row: FieldRow, narrow: number, wide: number) {
	let low = narrow
	let high = wide
	while (high - low > BREAK_PRECISION_PX) {
		const middle = (low + high) / 2
		if (await holdsAt(box, row, middle)) high = middle
		else low = middle
	}
	return high
}

function px(value: number) {
	return `${String(Math.round(value * 10) / 10)} px`
}

/**
 * Describes how `row` misses the margin floor at `floorPx`, or returns `undefined` when it keeps
 * it. A row on one line at its floor must still hold one line `MARGIN_FLOOR_PX` narrower. A row
 * that is wrapped or stacked at its floor must still be so `MARGIN_FLOOR_PX` wider.
 */
async function describeMarginMiss(box: HTMLElement, row: FieldRow, floorPx: number) {
	const name = nameFieldRow(row)
	const holdsAtFloor = await holdsAt(box, row, floorPx)
	const probePx = holdsAtFloor ? floorPx - MARGIN_FLOOR_PX : floorPx + MARGIN_FLOOR_PX
	const holdsAtProbe = await holdsAt(box, row, probePx)
	if (!row.element.isConnected)
		return `${name} is replaced between ${px(floorPx)} and ${px(probePx)}`
	if (holdsAtProbe === holdsAtFloor) return undefined

	const breakPx = holdsAtFloor
		? await findBreak(box, row, probePx, floorPx)
		: await findBreak(box, row, floorPx, probePx)
	return holdsAtFloor
		? `${name} holds one line down to ${px(breakPx)}, only ${px(floorPx - breakPx)} under its ${px(floorPx)} floor`
		: `${name} is wrapped or stacked at its ${px(floorPx)} floor and holds one line from ${px(breakPx)}, only ${px(breakPx - floorPx)} above it`
}

async function describeMarginMisses(box: HTMLElement, floorPx: number) {
	await document.fonts.ready
	await nextFrame()
	const misses: string[] = []
	for (const row of queryFieldRows(box)) {
		const miss = await describeMarginMiss(box, row, floorPx)
		if (miss !== undefined) misses.push(miss)
	}
	box.style.width = `${String(floorPx)}px`
	await nextFrame()
	return misses
}

vi.mock('@viamrobotics/svelte-sdk', async (importOriginal) => ({
	...(await importOriginal<typeof import('@viamrobotics/svelte-sdk')>()),
	...(await import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')),
	createStreamClient: () => ({ mediaStream: undefined }),
}))

describe('resourceWidgets sizes at the class floor', () => {
	beforeAll(loadFrames)

	beforeEach(() => {
		localStorage.clear()
		stageResourceStatuses([
			resourceStatus({ name: 'camera-1', subtype: 'camera' }),
			resourceStatus({ name: 'builtin', subtype: 'motion', type: 'service' }),
		])
	})

	describe('loaded', () => {
		it.each(classFloorCases)(
			'renders $triplet $key inside its $definition.size.width.min width class',
			async (testCase) => {
				stageReads(testCase)
				const { size } = testCase.definition
				const floorPx = WIDTH_CLASS_PX[size.width.min]

				const box = await renderAt(testCase, floorPx)

				await expect
					.poll(() => box.scrollWidth - box.clientWidth, {
						message: `${testCase.triplet} ${testCase.key} at its ${size.width.min} floor of ${String(floorPx)} px overflows its box`,
					})
					.toBeLessThanOrEqual(0)
			}
		)

		// DoCommand draws no heading to measure.
		it.each(classFloorCases.filter(({ key }) => key !== 'doCommand'))(
			'draws the heading of $triplet $key flush with its box, since the host adds the padding',
			async (testCase) => {
				stageReads(testCase)

				const box = await renderAt(testCase, WIDTH_CLASS_PX[testCase.definition.size.width.min])

				const heading = box.querySelector('h2, h3, h4')
				const insetPx =
					(heading?.getBoundingClientRect().left ?? Number.NaN) - box.getBoundingClientRect().left
				expect(Math.round(insetPx)).toBe(0)
			}
		)

		it.each(classFloorCases)(
			'renders $triplet $key inside its $definition.size.height height band',
			async (testCase) => {
				stageReads(testCase)
				const { size } = testCase.definition
				const floorPx = WIDTH_CLASS_PX[size.width.min]
				const message = `${testCase.triplet} ${testCase.key} at its ${size.width.min} floor of ${String(floorPx)} px, listed as height ${size.height}`

				const box = await renderAt(testCase, floorPx)

				await expect
					.poll(() => Math.ceil(box.getBoundingClientRect().height), { message })
					.toBeGreaterThan(HEIGHT_FLOOR_PX[size.height] - LINUX_TEXT_HEIGHT_SLACK_PX)

				await expect
					.poll(() => Math.ceil(box.getBoundingClientRect().height), { message })
					.toBeLessThanOrEqual(HEIGHT_CEILING_PX[size.height])
			}
		)
	})

	describe('margin floor', () => {
		it.each(classFloorCases)(
			'keeps every field row in $triplet $key at least the margin floor from where it wraps',
			async (testCase) => {
				stageReads(testCase)
				const { size } = testCase.definition
				const floorPx = WIDTH_CLASS_PX[size.width.min]

				const box = await renderAt(testCase, floorPx)
				await nextFrame()
				const misses = await describeMarginMisses(box, floorPx)
				const radians = within(box).queryByRole('radio', { name: 'Radians' })
				if (radians) {
					radians.click()
					const radianMisses = await describeMarginMisses(box, floorPx)
					misses.push(...radianMisses.map((miss) => `in radians, ${miss}`))
				}

				expect(
					misses,
					`${testCase.triplet} ${testCase.key} rows within the ${px(MARGIN_FLOOR_PX)} margin floor of where they wrap`
				).toEqual([])
			}
		)
	})

	describe('loading', () => {
		it.each(classFloorCases)(
			'renders $triplet $key inside its $definition.size.width.min width class while its reads are in flight',
			async (testCase) => {
				const { size } = testCase.definition
				const floorPx = WIDTH_CLASS_PX[size.width.min]

				const box = await renderAt(testCase, floorPx)

				await expect
					.poll(() => box.scrollWidth - box.clientWidth, {
						message: `${testCase.triplet} ${testCase.key} loading at its ${size.width.min} floor of ${String(floorPx)} px overflows its box`,
					})
					.toBeLessThanOrEqual(0)
			}
		)
	})

	describe('failed reads', () => {
		it.each(classFloorCases)(
			'renders $triplet $key inside its $definition.size.width.min width class after its reads fail',
			async (testCase) => {
				stageFailedReads(testCase)
				const { size } = testCase.definition
				const floorPx = WIDTH_CLASS_PX[size.width.min]

				const box = await renderAt(testCase, floorPx)

				await expect
					.poll(() => box.scrollWidth - box.clientWidth, {
						message: `${testCase.triplet} ${testCase.key} after a failed read at its ${size.width.min} floor of ${String(floorPx)} px overflows its box`,
					})
					.toBeLessThanOrEqual(0)
			}
		)
	})
})
