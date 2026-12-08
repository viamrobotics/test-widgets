import { flushSync } from 'svelte'
import { describe, expect, it } from 'vitest'

import { useEditedTargets } from '../useEditedTargets'

const DRIFT_THRESHOLD = 1

function createTargets(
	live: number[],
	threshold: (index: number) => number = () => DRIFT_THRESHOLD
) {
	return useEditedTargets<number>((index) => live[index] ?? 0, threshold)
}

describe('useEditedTargets', () => {
	it('follows the live value until a field is edited', () => {
		const live = [10, 20]
		const targets = createTargets(live)

		live[0] = 15

		expect(targets.target(0)).toBe(15)
		expect(targets.isEdited(0)).toBe(false)
	})

	it('holds an edited value while the live value moves', () => {
		const live = [10]
		const targets = createTargets(live)

		targets.edit(0, 50)
		live[0] = 15

		expect(targets.target(0)).toBe(50)
		expect(targets.isEdited(0)).toBe(true)
	})

	it('reports no drift within the threshold', () => {
		const live = [10]
		const targets = createTargets(live)

		targets.edit(0, 50)
		live[0] = 10.5

		expect(targets.drift(0)).toBeUndefined()
	})

	it('reports how far live moved since the edit', () => {
		const live = [10]
		const targets = createTargets(live)

		targets.edit(0, 50)
		live[0] = 13

		expect(targets.drift(0)).toBe(3)
	})

	it('re-measures drift from the baseline of the latest edit', () => {
		const live = [10]
		const targets = createTargets(live)
		targets.edit(0, 50)
		live[0] = 13

		targets.edit(0, 55)

		expect(targets.drift(0)).toBeUndefined()
	})

	it('reports no drift when the distance equals the threshold', () => {
		const live = [10]
		const targets = createTargets(live)

		targets.edit(0, 50)
		live[0] = 10 + DRIFT_THRESHOLD

		expect(targets.drift(0)).toBeUndefined()
	})

	it('reads the drift threshold for each key', () => {
		const live = [10, 10]
		const targets = createTargets(live, (index) => (index === 0 ? 1 : 5))
		targets.edit(0, 50)
		targets.edit(1, 50)
		live[0] = 13
		live[1] = 13

		expect(targets.drift(0), 'key 0 has a threshold of 1').toBe(3)
		expect(targets.drift(1), 'key 1 has a threshold of 5').toBeUndefined()
	})

	it('never reports drift for an unedited field', () => {
		const live = [10]
		const targets = createTargets(live)

		live[0] = 100

		expect(targets.drift(0)).toBeUndefined()
	})

	it('returns one field to live on reset and leaves the others edited', () => {
		const live = [10, 20]
		const targets = createTargets(live)
		targets.edit(0, 50)
		targets.edit(1, 60)

		targets.reset(0)

		expect(targets.target(0), 'the reset field follows live').toBe(10)
		expect(targets.isEdited(0)).toBe(false)
		expect(targets.target(1), 'the other field keeps its edit').toBe(60)
		expect(targets.isEdited(1)).toBe(true)
	})

	it('returns every field to live on resetAll', () => {
		const live = [10, 20]
		const targets = createTargets(live)
		targets.edit(0, 50)
		targets.edit(1, 60)

		targets.resetAll()

		expect(targets.target(0)).toBe(10)
		expect(targets.target(1)).toBe(20)
		expect(targets.isEdited(0)).toBe(false)
		expect(targets.isEdited(1)).toBe(false)
	})

	it('reruns an effect that reads target, isEdited and drift after an edit', () => {
		const live = [10]
		const targets = createTargets(live)
		const seen: { target: number; isEdited: boolean; drift: number | undefined }[] = []

		const stop = $effect.root(() => {
			$effect(() => {
				seen.push({
					target: targets.target(0),
					isEdited: targets.isEdited(0),
					drift: targets.drift(0),
				})
			})
		})

		flushSync()

		targets.edit(0, 50)
		flushSync()
		stop()

		expect(seen.at(-1)).toEqual({ target: 50, isEdited: true, drift: undefined })
	})
})
