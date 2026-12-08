import { render, screen, within } from '@testing-library/svelte'
import { Detection } from '@viamrobotics/sdk'
import { describe, expect, it } from 'vitest'

import Subject from '../DetectionList.svelte'

const person = new Detection({
	xMin: 112n,
	yMin: 64n,
	xMax: 298n,
	yMax: 410n,
	confidence: 0.924,
	className: 'person',
})

const dog = new Detection({
	xMin: 205n,
	yMin: 260n,
	xMax: 330n,
	yMax: 400n,
	confidence: 0.768,
	className: 'dog',
})

const unboxed = new Detection({ confidence: 0.5, className: 'cloud' })

function rowTexts() {
	return within(screen.getByRole('list', { name: 'Detections' }))
		.getAllByRole('listitem')
		.map((row) => row.textContent.replaceAll(/\s+/g, ' ').trim())
}

describe('DetectionList', () => {
	it('draws one row per detection', () => {
		render(Subject, { props: { detections: [person, dog] } })

		expect(rowTexts()).toEqual([
			'person 92.40 % (112, 64) to (298, 410)',
			'dog 76.80 % (205, 260) to (330, 400)',
		])
	})

	it('draws no box line for a detection without a pixel box', () => {
		render(Subject, { props: { detections: [unboxed] } })

		expect(rowTexts()).toEqual(['cloud 50.00 %'])
	})

	it.each([
		{ label: 'xMin', fields: { yMin: 64n, xMax: 298n, yMax: 410n } },
		{ label: 'yMin', fields: { xMin: 112n, xMax: 298n, yMax: 410n } },
		{ label: 'xMax', fields: { xMin: 112n, yMin: 64n, yMax: 410n } },
		{ label: 'yMax', fields: { xMin: 112n, yMin: 64n, xMax: 298n } },
	])('draws no box line when $label is missing', ({ fields }) => {
		render(Subject, {
			props: { detections: [new Detection({ ...fields, confidence: 0.5, className: 'cloud' })] },
		})

		expect(rowTexts()).toEqual(['cloud 50.00 %'])
	})

	it('reads - when there are no detections', () => {
		render(Subject, { props: { detections: [] } })

		expect(screen.getByRole('group', { name: 'Detections' })).toHaveTextContent('-')
		expect(screen.queryByRole('list')).not.toBeInTheDocument()
	})
})
