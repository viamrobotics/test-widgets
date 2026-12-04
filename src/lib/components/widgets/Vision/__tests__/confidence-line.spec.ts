import { describe, expect, it } from 'vitest'

import { describeConfidenceLine } from '../confidence-line.ts'

interface ConfidenceRow {
	label: string
	minimum: number | undefined
	labels: Record<string, number> | undefined
}

describe('describeConfidenceLine', () => {
	it.each<ConfidenceRow & { line: string }>([
		{ label: 'a minimum alone', minimum: 0.5, labels: undefined, line: 'Showing 0.5 and above' },
		{
			label: 'one label alone',
			minimum: undefined,
			labels: { dog: 0.7 },
			line: 'Showing dog 0.7 and above',
		},
		{
			label: 'labels and a minimum',
			minimum: 0.4,
			labels: { dog: 0.7, cat: 0.6 },
			line: 'Showing dog 0.7, cat 0.6, others 0.4 and above',
		},
		{ label: 'a minimum of 0', minimum: 0, labels: undefined, line: 'Showing 0 and above' },
		{
			label: 'a label confidence of 1',
			minimum: undefined,
			labels: { dog: 1 },
			line: 'Showing dog 1 and above',
		},
	])('says $line for $label', ({ minimum, labels, line }) => {
		expect(describeConfidenceLine(minimum, labels)).toBe(line)
	})

	it.each<ConfidenceRow>([
		{ label: 'no confidence at all', minimum: undefined, labels: undefined },
		{ label: 'an empty label map', minimum: undefined, labels: {} },
		{ label: 'a minimum above 1', minimum: 1.5, labels: undefined },
		{ label: 'a negative minimum', minimum: -0.1, labels: undefined },
		{ label: 'a minimum that is not a number', minimum: Number.NaN, labels: undefined },
		{ label: 'a label confidence above 1', minimum: undefined, labels: { dog: 2 } },
	])('says nothing for $label', ({ minimum, labels }) => {
		expect(describeConfidenceLine(minimum, labels)).toBeUndefined()
	})

	it('ignores an out of range label and keeps the minimum alone', () => {
		expect(describeConfidenceLine(0.3, { dog: 2 })).toBe('Showing 0.3 and above')
	})

	it('ignores an out of range minimum and keeps the labels', () => {
		expect(describeConfidenceLine(1.5, { dog: 0.7 })).toBe('Showing dog 0.7 and above')
	})
})
