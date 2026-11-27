import '../../../../../app.css'

import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { tick } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'

import Subject from '../Position.svelte'

const NARROW_HOST_WIDTH = '302px'
const WIDE_HOST_WIDTH = '672px'
const NUMBERED_THIRTEEN = { numPositions: 13, labels: [] }
const NUMBERED_TWELVE = { numPositions: 12, labels: [] }
const LABELED_THREE = { numPositions: 3, labels: ['Off', 'On', 'Auto'] }
const HELD_BACK_REASON = 'Waiting for the last position change to finish.'

interface RenderOptions {
	currentPosition?: number
	isBusy?: boolean
	onSelect?: (position: number) => void
}

const hosts: HTMLElement[] = []

const hostOfWidth = (width: string) => {
	const host = document.createElement('div')
	host.style.width = width
	document.body.append(host)
	hosts.push(host)
	return host
}

const nextResizePass = (node: HTMLElement) =>
	new Promise<void>((resolve) => {
		const observer = new ResizeObserver(() => {
			observer.disconnect()
			resolve()
		})
		observer.observe(node)
	})

const renderAt = async (
	width: string,
	positions: { numPositions: number; labels: string[] },
	{ currentPosition = 1, isBusy = false, onSelect = vi.fn() }: RenderOptions = {}
) => {
	const host = hostOfWidth(width)
	const result = render(Subject, {
		target: host,
		props: { ...positions, currentPosition, isBusy, onSelect },
	})
	await document.fonts.ready
	await nextResizePass(host)
	await tick()
	return { host, onSelect, ...result }
}

const renderMeasuredAsSelect = async (positions: { numPositions: number; labels: string[] }) => {
	const result = await renderAt(WIDE_HOST_WIDTH, positions)
	await screen.findByRole('radiogroup', { name: 'Position' })
	result.host.style.width = NARROW_HOST_WIDTH
	const select = await screen.findByRole('combobox', { name: 'Position' })
	return { ...result, select }
}

const labelOf = (group: HTMLElement) => {
	const label = document.querySelector<HTMLElement>(
		`[id="${group.getAttribute('aria-labelledby') ?? ''}"]`
	)
	if (!label) throw new Error('The group has no visible label')
	return label
}

afterEach(() => {
	for (const host of hosts.splice(0)) host.remove()
	document.documentElement.style.removeProperty('font-size')
})

describe('Switch position toggle', () => {
	it('calls onSelect with a picked position', async () => {
		const { onSelect } = await renderAt(NARROW_HOST_WIDTH, LABELED_THREE)

		await userEvent.click(await screen.findByRole('radio', { name: 'Auto' }))

		expect(onSelect).toHaveBeenCalledWith(2)
	})

	it('keeps the selection on the reported position after a pick', async () => {
		await renderAt(NARROW_HOST_WIDTH, LABELED_THREE)

		await userEvent.click(await screen.findByRole('radio', { name: 'Auto' }))

		expect(screen.getByRole('radio', { name: 'On' })).toBeChecked()
		expect(screen.getByRole('radio', { name: 'Auto' })).not.toBeChecked()
	})

	it('sends nothing when the reported position is picked again', async () => {
		const { onSelect } = await renderAt(NARROW_HOST_WIDTH, LABELED_THREE)

		await userEvent.click(await screen.findByRole('radio', { name: 'On' }))

		expect(onSelect).not.toHaveBeenCalled()
	})

	it('sends nothing when the reported position is picked again from the Select', async () => {
		const { onSelect } = await renderAt(NARROW_HOST_WIDTH, NUMBERED_THIRTEEN, {
			currentPosition: 4,
		})

		await userEvent.click(screen.getByRole('combobox', { name: 'Position' }))
		await userEvent.click(await screen.findByRole('option', { name: '4' }))

		expect(onSelect).not.toHaveBeenCalled()
	})

	it('picks the right position when two share a label', async () => {
		const { onSelect } = await renderAt(
			NARROW_HOST_WIDTH,
			{ numPositions: 3, labels: ['On', 'On', 'Off'] },
			{ currentPosition: 2 }
		)

		const radios = await screen.findAllByRole('radio', { name: 'On' })
		const secondOn = radios[1]
		if (!secondOn) throw new Error('The second On position did not render')
		await userEvent.click(secondOn)

		expect(onSelect).toHaveBeenCalledWith(1)
	})

	it('numbers unlabeled positions from 0', async () => {
		await renderAt(NARROW_HOST_WIDTH, { numPositions: 3, labels: [] }, { currentPosition: 0 })

		await screen.findByRole('radiogroup', { name: 'Position' })

		expect(screen.getAllByRole('radio').map((radio) => radio.textContent)).toEqual(['0', '1', '2'])
	})

	it('keeps every item at least 24 px wide', async () => {
		await renderAt(NARROW_HOST_WIDTH, { numPositions: 3, labels: [] }, { currentPosition: 0 })

		await screen.findByRole('radiogroup', { name: 'Position' })
		const widths = screen.getAllByRole('radio').map((radio) => radio.getBoundingClientRect().width)

		expect(
			Math.min(...widths),
			'narrowest item, the 24 px minimum target size'
		).toBeGreaterThanOrEqual(24)
	})

	it('holds the Select back while a pick is in flight, without the disabled attribute', async () => {
		await renderAt(NARROW_HOST_WIDTH, NUMBERED_THIRTEEN, { isBusy: true })

		const control = await screen.findByRole('combobox', { name: 'Position' })

		expect(control).toHaveAttribute('aria-disabled', 'true')
		expect(control).not.toHaveAttribute('disabled')
		expect(control).toHaveAccessibleDescription(HELD_BACK_REASON)
	})

	it('does not open the held-back Select on a click', async () => {
		await renderAt(NARROW_HOST_WIDTH, NUMBERED_THIRTEEN, { isBusy: true })
		const control = await screen.findByRole('combobox', { name: 'Position' })

		await userEvent.click(control)

		expect(control).toHaveAttribute('aria-expanded', 'false')
		expect(screen.queryByRole('option')).not.toBeInTheDocument()
	})
})

describe('Switch position toggle while a pick is in flight', () => {
	it('holds every radio back without the disabled attribute', async () => {
		await renderAt(NARROW_HOST_WIDTH, LABELED_THREE, { isBusy: true })

		const radios = await screen.findAllByRole('radio')

		for (const radio of radios) {
			expect(radio).toHaveAttribute('aria-disabled', 'true')
			expect(radio).not.toHaveAttribute('disabled')
		}
	})

	it('describes a held-back radio with the reason', async () => {
		await renderAt(NARROW_HOST_WIDTH, LABELED_THREE, { isBusy: true })

		expect(await screen.findByRole('radio', { name: 'Auto' })).toHaveAccessibleDescription(
			HELD_BACK_REASON
		)
	})

	it('draws the busy reason once for the radiogroup', async () => {
		await renderAt(NARROW_HOST_WIDTH, LABELED_THREE, { isBusy: true })

		const radios = await screen.findAllByRole('radio')
		const reasons = screen.getAllByText(HELD_BACK_REASON)

		expect(reasons).toHaveLength(1)
		for (const radio of radios) expect(radio).toHaveAttribute('aria-describedby', reasons[0]?.id)
	})

	it('keeps each held-back radio a direct child of its group, so the segments join', async () => {
		await renderAt(NARROW_HOST_WIDTH, LABELED_THREE, { isBusy: true })

		const group = await screen.findByRole('radiogroup', { name: 'Position' })

		for (const radio of screen.getAllByRole('radio')) expect(radio.parentElement).toBe(group)
	})

	it('keeps the selected held-back radio focusable', async () => {
		await renderAt(NARROW_HOST_WIDTH, LABELED_THREE, { isBusy: true })
		await screen.findByRole('radiogroup', { name: 'Position' })

		await userEvent.tab()

		expect(screen.getByRole('radio', { name: 'On' })).toHaveFocus()
	})

	it('sends no pick when a held-back radio is clicked', async () => {
		const { onSelect } = await renderAt(NARROW_HOST_WIDTH, LABELED_THREE, { isBusy: true })

		await userEvent.click(await screen.findByRole('radio', { name: 'Auto' }))

		expect(onSelect).not.toHaveBeenCalled()
		expect(screen.getByRole('radio', { name: 'On' })).toBeChecked()
	})

	it('moves focus with the arrow keys but sends no pick from the keyboard', async () => {
		const { onSelect, rerender } = await renderAt(NARROW_HOST_WIDTH, LABELED_THREE, {
			isBusy: true,
		})
		await screen.findByRole('radiogroup', { name: 'Position' })

		await userEvent.tab()
		await userEvent.keyboard('{ArrowRight}')

		expect(screen.getByRole('radio', { name: 'Auto' }), 'roving focus').toHaveFocus()

		await userEvent.keyboard(' ')
		await userEvent.keyboard('{Enter}')

		expect(onSelect).not.toHaveBeenCalled()

		await rerender({ isBusy: false })
		await userEvent.keyboard(' ')

		expect(onSelect, 'Space once the pick settles').toHaveBeenCalledWith(2)
	})
})

describe('Switch position width rule', () => {
	it('puts 3 labeled positions beside the label', async () => {
		await renderAt(NARROW_HOST_WIDTH, LABELED_THREE)

		const group = await screen.findByRole('radiogroup', { name: 'Position' })
		const label = labelOf(group)

		expect(group.getBoundingClientRect().top, 'group top').toBeLessThan(
			label.getBoundingClientRect().bottom
		)
	})

	it('drops 12 numbered positions under the label', async () => {
		await renderAt(NARROW_HOST_WIDTH, NUMBERED_TWELVE)

		const group = await screen.findByRole('radiogroup', { name: 'Position' })
		const label = labelOf(group)

		expect(group.getBoundingClientRect().top, 'group top').toBeGreaterThanOrEqual(
			label.getBoundingClientRect().bottom
		)
	})

	it('draws 13 numbered positions as a Select', async () => {
		const { select } = await renderMeasuredAsSelect(NUMBERED_THIRTEEN)

		expect(select).toBeInTheDocument()
		expect(screen.queryByRole('radio')).not.toBeInTheDocument()
	})

	it('draws 13 numbered positions as the toggle group when the host is wide', async () => {
		await renderAt(WIDE_HOST_WIDTH, NUMBERED_THIRTEEN)

		await screen.findByRole('radiogroup', { name: 'Position' })

		expect(screen.getAllByRole('radio')).toHaveLength(13)
		expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
	})

	it('swaps the toggle group for a Select when the host narrows', async () => {
		const { host } = await renderAt(WIDE_HOST_WIDTH, NUMBERED_THIRTEEN)
		await screen.findByRole('radiogroup', { name: 'Position' })

		host.style.width = NARROW_HOST_WIDTH

		expect(await screen.findByRole('combobox', { name: 'Position' })).toBeInTheDocument()
	})

	it('moves focus to the Select when the host narrows under a focused radio', async () => {
		const { host } = await renderAt(WIDE_HOST_WIDTH, NUMBERED_THIRTEEN)
		await screen.findByRole('radiogroup', { name: 'Position' })
		const radio = screen.getAllByRole('radio')[0]
		if (!radio) throw new Error('The toggle group drew no radio')
		radio.focus()
		expect(radio).toHaveFocus()

		host.style.width = NARROW_HOST_WIDTH

		const select = await screen.findByRole('combobox', { name: 'Position' })
		await vi.waitFor(() => {
			expect(select).toHaveFocus()
		})
	})

	it('moves focus to the selected radio when the host widens under a focused Select', async () => {
		const { host } = await renderAt(NARROW_HOST_WIDTH, NUMBERED_THIRTEEN, { currentPosition: 4 })
		const select = await screen.findByRole('combobox', { name: 'Position' })
		select.focus()

		host.style.width = WIDE_HOST_WIDTH

		const radio = await screen.findByRole('radio', { name: '4' })
		await vi.waitFor(() => {
			expect(radio).toHaveFocus()
		})
	})

	it('leaves focus alone when a swap happens with focus elsewhere', async () => {
		const { host } = await renderAt(WIDE_HOST_WIDTH, NUMBERED_THIRTEEN)
		await screen.findByRole('radiogroup', { name: 'Position' })

		host.style.width = NARROW_HOST_WIDTH

		expect(await screen.findByRole('combobox', { name: 'Position' })).not.toHaveFocus()
	})

	it('sends one pick from the Select', async () => {
		const { onSelect } = await renderAt(NARROW_HOST_WIDTH, NUMBERED_THIRTEEN)

		await userEvent.click(await screen.findByRole('combobox', { name: 'Position' }))
		await userEvent.click(await screen.findByRole('option', { name: '12' }))

		expect(onSelect).toHaveBeenCalledTimes(1)
		expect(onSelect).toHaveBeenCalledWith(12)
	})

	it('re-chooses the layout when the item list changes on the same mount', async () => {
		const { rerender } = await renderAt(NARROW_HOST_WIDTH, LABELED_THREE)
		expect(await screen.findAllByRole('radio'), '3 labeled positions first').toHaveLength(3)

		await rerender(NUMBERED_THIRTEEN)

		expect(await screen.findByRole('combobox', { name: 'Position' })).toBeInTheDocument()
		expect(screen.queryByRole('radio')).not.toBeInTheDocument()
	})

	it('re-measures when a late font widens the items', async () => {
		await renderAt(NARROW_HOST_WIDTH, LABELED_THREE)
		await screen.findByRole('radiogroup', { name: 'Position' })

		document.documentElement.style.fontSize = '64px'

		expect(await screen.findByRole('combobox', { name: 'Position' })).toBeInTheDocument()
	})

	it.each([
		{
			layout: 'beside',
			arrange: async () => {
				const { host } = await renderAt(NARROW_HOST_WIDTH, LABELED_THREE)
				return { host, control: await screen.findByRole('radiogroup', { name: 'Position' }) }
			},
		},
		{
			layout: 'under',
			arrange: async () => {
				const { host } = await renderAt(NARROW_HOST_WIDTH, NUMBERED_TWELVE)
				return { host, control: await screen.findByRole('radiogroup', { name: 'Position' }) }
			},
		},
		{
			layout: 'select',
			arrange: async () => {
				const { host, select } = await renderMeasuredAsSelect(NUMBERED_THIRTEEN)
				return { host, control: select }
			},
		},
	])('does not scroll the host horizontally in the $layout layout', async ({ arrange }) => {
		const { host, control } = await arrange()

		expect(control.scrollWidth, 'control').toBeLessThanOrEqual(control.clientWidth)
		expect(host.scrollWidth, 'host').toBeLessThanOrEqual(host.clientWidth)
	})
})
