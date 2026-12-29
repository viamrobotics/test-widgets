import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { Classification } from '@viamrobotics/sdk'
import { type ComponentProps, tick } from 'svelte'
import { afterEach, describe, expect, it } from 'vitest'

import type { DetectionsContext } from '../context.svelte.ts'

import '../../../../../app.css'
import { createDetectionContext, DETECTIONS_CONTEXT_KEY } from '../context.svelte.ts'
import Subject from '../Legend.svelte'
import { classifications } from './fixtures/classifications.ts'
import { detection } from './fixtures/detections.ts'

let cleanup: (() => void) | undefined

const detectionsOnly = { classificationsSupported: false, detectionsSupported: true }

function WAGYU_AND_CAVIAR() {
	return [
		{ ...detection },
		{ ...detection, confidence: 0.2 },
		{ ...detection, className: 'Caviar' },
	]
}

function createContext(
	getDetections: Parameters<typeof createDetectionContext>[0]
): DetectionsContext {
	let context: DetectionsContext | undefined
	cleanup = $effect.root(() => {
		context = createDetectionContext(getDetections)
	})

	if (!context) throw new Error('createDetectionContext did not run')
	return context
}

function renderLegend(context: DetectionsContext, props: ComponentProps<typeof Subject>) {
	return render(Subject, { context: new Map([[DETECTIONS_CONTEXT_KEY, context]]), props })
}

afterEach(() => {
	cleanup?.()
	cleanup = undefined
})

describe('<Legend>', () => {
	it('adds expandable label sections with the count and confidence levels per section', async () => {
		const user = userEvent.setup()
		renderLegend(createContext(WAGYU_AND_CAVIAR), detectionsOnly)

		await user.click(screen.getByRole('button', { name: 'Wagyu 2' }))

		expect(
			screen.getByRole('button', { name: 'Wagyu 50%' }),
			'first Wagyu item'
		).toBeInTheDocument()

		expect(
			screen.getByRole('button', { name: 'Wagyu 20%' }),
			'second Wagyu item'
		).toBeInTheDocument()

		await user.click(screen.getByRole('button', { name: 'Caviar 1' }))

		expect(screen.getByRole('button', { name: 'Caviar 50%' }), 'Caviar item').toBeInTheDocument()
	})

	it('ends the counts of a short and a long label at one x', () => {
		const { container } = renderLegend(
			createContext(() => [
				{ ...detection, className: 'Egg' },
				{ ...detection, className: 'A much longer label than the other one' },
			]),
			detectionsOnly
		)

		container.style.width = '240px'

		const [short, long] = screen
			.getAllByRole('button')
			.map((button) => within(button).getByText('1').getBoundingClientRect().right)

		expect(short).toBeGreaterThan(0)
		expect(long).toBeCloseTo(short ?? 0, 0)
	})

	it('holds no heading in the label button, and lists the detections it opens', async () => {
		const user = userEvent.setup()
		renderLegend(
			createContext(() => [{ ...detection }]),
			detectionsOnly
		)

		const trigger = screen.getByRole('button', { name: 'Wagyu 1' })

		expect(within(trigger).queryByRole('heading')).not.toBeInTheDocument()

		await user.click(trigger)

		expect(screen.getByRole('list', { name: 'Wagyu detections' })).toBeVisible()
	})

	it('adds the detections of a hovered label to hovered, and clears them when it is left', async () => {
		const user = userEvent.setup()
		const context = createContext(WAGYU_AND_CAVIAR)
		renderLegend(context, detectionsOnly)

		await user.hover(screen.getByRole('button', { name: 'Wagyu 2' }))
		await tick()

		const wagyuIds = (context.byLabel['Wagyu']?.detections ?? []).map((item) => item.id)
		expect(wagyuIds, 'the Wagyu detections').toHaveLength(2)
		expect([...context.hovered].toSorted(), 'hovered over Wagyu').toEqual(wagyuIds.toSorted())

		await user.unhover(screen.getByRole('button', { name: 'Wagyu 2' }))
		await tick()

		expect([...context.hovered], 'hovered after leaving').toEqual([])
	})

	it('expands the label of a selected detection', async () => {
		const context = createContext(WAGYU_AND_CAVIAR)
		renderLegend(context, detectionsOnly)
		expect(screen.queryByRole('list', { name: 'Caviar detections' }), 'before selecting').toBeNull()

		context.selected = context.byLabel['Caviar']?.detections[0]?.id ?? null
		await tick()

		expect(screen.getByRole('list', { name: 'Caviar detections' })).toBeVisible()
		expect(screen.queryByRole('list', { name: 'Wagyu detections' })).toBeNull()
	})

	it('lists classifications alone, highest confidence first, when only they are supported', () => {
		renderLegend(
			createContext(() => []),
			{
				classificationsSupported: true,
				detectionsSupported: false,
				classifications: [
					new Classification({ className: 'liopleurodon', confidence: 0.1 }),
					new Classification({ className: 'dog', confidence: 0.5 }),
					new Classification({ className: 'dragon', confidence: 0.4 }),
				],
			}
		)

		const list = screen.getByRole('list', { name: 'Classifications' })
		expect(screen.queryByRole('radiogroup', { name: 'Legend view' })).not.toBeInTheDocument()
		expect(
			within(list)
				.getAllByRole('listitem')
				.map((item) => item.textContent)
		).toEqual(['dog 50.00 %', 'dragon 40.00 %', 'liopleurodon 10.00 %'])
	})

	it('lists the 100 most confident classifications and no more', () => {
		const many = Array.from(
			{ length: 101 },
			(_, index) =>
				new Classification({ className: `class-${index.toString()}`, confidence: 1 - index / 200 })
		)

		renderLegend(
			createContext(() => []),
			{
				classificationsSupported: true,
				detectionsSupported: false,
				classifications: many,
			}
		)

		const items = within(screen.getByRole('list', { name: 'Classifications' })).getAllByRole(
			'listitem'
		)

		expect(items).toHaveLength(100)
		expect(items.at(-1)).toHaveTextContent('class-99 50.50 %')
		expect(screen.queryByText('class-100')).not.toBeInTheDocument()
	})

	it('offers no Legend view toggle when only detections are supported', () => {
		renderLegend(
			createContext(() => [detection]),
			detectionsOnly
		)

		expect(screen.queryByRole('radiogroup', { name: 'Legend view' })).not.toBeInTheDocument()
		expect(screen.getByRole('list', { name: 'Labels' })).toBeInTheDocument()
	})

	it('switches from Labels to Classifications with the Legend view toggle when both are supported', async () => {
		const user = userEvent.setup()
		renderLegend(
			createContext(() => [detection]),
			{
				classificationsSupported: true,
				detectionsSupported: true,
				classifications,
			}
		)

		expect(screen.getByRole('radiogroup', { name: 'Legend view' })).toBeInTheDocument()
		expect(screen.getByRole('radio', { name: 'Labels' })).toBeChecked()

		await user.click(screen.getByRole('radio', { name: 'Classifications' }))

		expect(screen.getByRole('list', { name: 'Classifications' })).toBeInTheDocument()
		expect(screen.queryByRole('list', { name: 'Labels' })).not.toBeInTheDocument()
	})

	it('switches back from Classifications to Labels', async () => {
		const user = userEvent.setup()
		renderLegend(
			createContext(() => [detection]),
			{
				classificationsSupported: true,
				detectionsSupported: true,
				classifications,
			}
		)

		await user.click(screen.getByRole('radio', { name: 'Classifications' }))
		expect(screen.queryByRole('list', { name: 'Labels' }), 'on Classifications').toBeNull()

		await user.click(screen.getByRole('radio', { name: 'Labels' }))

		expect(screen.getByRole('list', { name: 'Labels' })).toBeInTheDocument()
		expect(screen.queryByRole('list', { name: 'Classifications' })).not.toBeInTheDocument()
	})

	it('drops the picked view when detectionsSupported changes', async () => {
		const user = userEvent.setup()
		const { rerender } = renderLegend(
			createContext(() => [detection]),
			{
				classificationsSupported: true,
				detectionsSupported: true,
				classifications,
			}
		)

		await user.click(screen.getByRole('radio', { name: 'Classifications' }))
		expect(screen.queryByRole('list', { name: 'Labels' }), 'on Classifications').toBeNull()

		await rerender({ detectionsSupported: false })
		await rerender({ detectionsSupported: true })

		expect(screen.getByRole('list', { name: 'Labels' })).toBeInTheDocument()
	})
})
