import { render, within } from '@testing-library/svelte'
import {
	resourceStatus,
	stageQuery,
	stageResourceStatuses,
	stageRobotQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import type { ResourceWidgetDefinition, ResourceWidgetsEntry } from '../resource-widget-types.ts'

import { commonWidgets } from '../common-widgets.ts'
import { ResourceTriplets } from '../resource-triplet.ts'
import { resourceWidgets } from '../resource-widgets.ts'
import { WIDTH_CLASS_PX } from '../widget-size.ts'
import {
	loadFrames,
	ReadsClient,
	RESOURCE_FIXTURES,
	type ResourceReads,
	type RobotReads,
	WIDGET_DATA_OVERRIDES,
	WIDGET_ROBOT_OVERRIDES,
} from './__fixtures__/class-floor-widgets.ts'
import ClassFloorFrame from './__fixtures__/ClassFloorFrame.svelte'

vi.mock('@viamrobotics/svelte-sdk', async (importOriginal) => ({
	...(await importOriginal<typeof import('@viamrobotics/svelte-sdk')>()),
	...(await import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')),
	createStreamClient: () => ({ mediaStream: undefined }),
}))

const PART_ID = 'part-1'
const BOX_TEST_ID = 'class-floor-box'

const HEIGHT_CEILING_PX = { sm: 120, md: 240, lg: 480, xl: Number.POSITIVE_INFINITY }
const HEIGHT_FLOOR_PX = { sm: 0, md: 120, lg: 240, xl: 480 }
// Linux draws the same text a few pixels taller than macOS, so a widget near a band edge may sit
// either side of it. The floor only rejects a widget clearly small enough for the band below.
const FLOOR_SLACK_PX = 8

interface ClassFloorCase {
	triplet: string
	key: string
	definition: ResourceWidgetDefinition
}

const resourceEntries: [string, ResourceWidgetsEntry][] = Object.entries(resourceWidgets)

// The common widgets apply to every resource. A camera hosts them, since its status is staged below.
const COMMON_WIDGETS_HOST = ResourceTriplets.Camera

const CLASS_FLOOR_CASES: ClassFloorCase[] = [
	...resourceEntries.flatMap(([triplet, entry]) =>
		Object.entries(entry.widgets).map(([key, definition]) => ({ triplet, key, definition }))
	),
	...Object.entries(commonWidgets.widgets).map(([key, definition]) => ({
		triplet: COMMON_WIDGETS_HOST,
		key,
		definition,
	})),
]

const fixtureFor = (triplet: string) => {
	const fixture = RESOURCE_FIXTURES[triplet]
	if (!fixture) throw new Error(`No resource fixture for ${triplet}`)
	return fixture
}

const dataFor = ({ triplet, key }: ClassFloorCase): ResourceReads =>
	(WIDGET_DATA_OVERRIDES[`${triplet}.${key}`] ?? fixtureFor(triplet).data)()

const robotDataFor = ({ triplet, key }: ClassFloorCase): RobotReads =>
	(WIDGET_ROBOT_OVERRIDES[`${triplet}.${key}`] ?? fixtureFor(triplet).robot ?? (() => ({})))()

const stageReads = (testCase: ClassFloorCase) => {
	for (const [method, value] of Object.entries(dataFor(testCase))) {
		stageQuery(ReadsClient, method, { data: value })
	}
	const { frameSystemConfig, getPose } = robotDataFor(testCase)
	if (frameSystemConfig) stageRobotQuery('frameSystemConfig', { data: frameSystemConfig })
	if (getPose) stageRobotQuery('getPose', { data: getPose })
}

const stageFailedReads = (testCase: ClassFloorCase) => {
	const error = new Error('read failed')
	for (const method of Object.keys(dataFor(testCase))) {
		stageQuery(ReadsClient, method, { error })
	}
	const { frameSystemConfig, getPose } = robotDataFor(testCase)
	if (frameSystemConfig) stageRobotQuery('frameSystemConfig', { error })
	if (getPose) stageRobotQuery('getPose', { error })
}

const renderAt = async (testCase: ClassFloorCase, width: number) => {
	await document.fonts.ready
	const { container } = render(ClassFloorFrame, {
		component: testCase.definition.component,
		partID: PART_ID,
		resourceName: fixtureFor(testCase.triplet).resourceName,
		width,
	})
	return within(container).getByTestId(BOX_TEST_ID)
}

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
		it.each(CLASS_FLOOR_CASES)(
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

		it.each(CLASS_FLOOR_CASES)(
			'renders $triplet $key inside its $definition.size.height height band',
			async (testCase) => {
				stageReads(testCase)
				const { size } = testCase.definition
				const floorPx = WIDTH_CLASS_PX[size.width.min]
				const message = `${testCase.triplet} ${testCase.key} at its ${size.width.min} floor of ${String(floorPx)} px, listed as height ${size.height}`

				const box = await renderAt(testCase, floorPx)

				await expect
					.poll(() => Math.ceil(box.getBoundingClientRect().height), { message })
					.toBeGreaterThan(HEIGHT_FLOOR_PX[size.height] - FLOOR_SLACK_PX)
				await expect
					.poll(() => Math.ceil(box.getBoundingClientRect().height), { message })
					.toBeLessThanOrEqual(HEIGHT_CEILING_PX[size.height])
			}
		)
	})

	describe('loading', () => {
		it.each(CLASS_FLOOR_CASES)(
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
		it.each(CLASS_FLOOR_CASES)(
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
