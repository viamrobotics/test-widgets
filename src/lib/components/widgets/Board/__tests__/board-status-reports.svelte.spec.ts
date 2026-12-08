import { flushSync } from 'svelte'
import { afterEach, describe, expect, it } from 'vitest'

import { createBoardStatusReports } from '../board-status-reports.svelte'

const stops: (() => void)[] = []

afterEach(() => {
	for (const stop of stops.splice(0)) stop()
})

describe('createBoardStatusReports', () => {
	it('reads an empty string while no row reports', () => {
		const reports = createBoardStatusReports()

		expect(reports.text).toBe('')
	})

	it('reads the latest report across rows', () => {
		const reports = createBoardStatusReports()

		reports.report('d1', 'Reading d1')
		reports.report('d2', 'Reading d2')

		expect(reports.text).toBe('Reading d2')
	})

	it('moves a row to latest when it reports again', () => {
		const reports = createBoardStatusReports()
		reports.report('d1', 'Reading d1')
		reports.report('d2', 'Reading d2')

		reports.report('d1', 'd1 failed')

		expect(reports.text).toBe('d1 failed')
	})

	it('falls back to the earlier report when the latest row reports an empty string', () => {
		const reports = createBoardStatusReports()
		reports.report('d1', 'Reading d1')
		reports.report('d2', 'Reading d2')

		reports.report('d2', '')

		expect(reports.text).toBe('Reading d1')
	})

	it('reads an empty string once every row has cleared', () => {
		const reports = createBoardStatusReports()
		reports.report('d1', 'Reading d1')

		reports.report('d1', '')

		expect(reports.text).toBe('')
	})

	it('does not rerun an effect that reports', () => {
		const reports = createBoardStatusReports()
		let runs = 0
		stops.push(
			$effect.root(() => {
				$effect(() => {
					runs += 1
					reports.report('d1', 'Reading d1')
				})
			})
		)

		flushSync()

		expect(runs).toBe(1)
		expect(reports.text).toBe('Reading d1')
	})

	it('updates an effect that reads the text when a row reports', () => {
		const reports = createBoardStatusReports()
		const seen: string[] = []
		stops.push(
			$effect.root(() => {
				$effect(() => {
					seen.push(reports.text)
				})
			})
		)

		flushSync()

		reports.report('d1', 'Reading d1')
		flushSync()

		expect(seen).toEqual(['', 'Reading d1'])
	})
})
