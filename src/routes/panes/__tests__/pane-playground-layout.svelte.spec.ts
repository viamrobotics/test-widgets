import '../../../app.css'

import { render, screen, waitFor } from '@testing-library/svelte'
import { userEvent } from '@testing-library/user-event'
import { tick } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'

import Subject from '../pane-playground.svelte'
import {
	DEFAULT_RESOURCE_STATUSES,
	machineResources,
} from './__fixtures__/machine-resources.svelte'
import { pickWidget } from './__fixtures__/pane-sidebar'

vi.mock('#lib/common-widgets.js', () => import('./__fixtures__/no-common-widgets'))
vi.mock('#lib/resource-widgets.js', async () => {
	const { stubWidgetsForResource } = await import('./__fixtures__/stub-widgets-for-resource')
	return { widgetsForResource: stubWidgetsForResource }
})

vi.mock('@viamrobotics/svelte-sdk', async (importOriginal) => {
	const { machineResources: resources } = await import('./__fixtures__/machine-resources.svelte')
	return {
		...(await importOriginal<typeof import('@viamrobotics/svelte-sdk')>()),
		useConnectionStatus: () => ({ current: 'connected' }),
		useResourceStatuses: () => ({ current: [] }),
		useMachineStatus: () => ({
			query: { isPending: false, error: null },
			get current() {
				return { resources: resources.current }
			},
		}),
	}
})

const renderAt = (width: number) => {
	const { container } = render(Subject, { partID: 'part-1' })
	container.style.cssText = `display: flex; flex-direction: column; height: 700px; width: ${width}px`
	return container
}

const PANES_HORIZONTAL_CHROME = 256

const panesBox = () => {
	const box = document.querySelector<HTMLElement>('main > div')
	if (!box) throw new Error('No Panes box')
	return box
}

const nextFrame = () =>
	new Promise<void>((resolve) => {
		requestAnimationFrame(() => {
			resolve()
		})
	})

const renderSettledAt = async (width: number) => {
	const container = renderAt(width)
	await document.fonts.ready
	await waitFor(() => {
		expect(rowSplitShare()).toBe(50)
	})
	await vi.waitFor(() => {
		expect(panesBox().clientWidth).toBe(width - PANES_HORIZONTAL_CHROME)
	})
	await nextFrame()
	await nextFrame()
	return container
}

const rowSeparator = () => {
	const [separator] = screen.getAllByRole('separator')
	if (!separator) throw new Error('No row split')
	return separator
}

const columnSeparator = () => {
	const separator = screen.getAllByRole('separator').at(1)
	if (!separator) throw new Error('No column split')
	return separator
}

const rowSplitShare = () => Number(rowSeparator().getAttribute('aria-valuenow'))

const columnSplitShare = () => Number(columnSeparator().getAttribute('aria-valuenow'))

const paneIds = () =>
	[...document.querySelectorAll<HTMLElement>('[data-pane-id]')].map((pane) => pane.dataset.paneId)

afterEach(() => {
	machineResources.current = DEFAULT_RESOURCE_STATUSES
})

describe('Pane playground layout', () => {
	it('snaps a divider dragged under a pane minimum to that minimum', async () => {
		const user = userEvent.setup()
		await renderSettledAt(1200)

		await user.click(rowSeparator())
		await user.keyboard('{Home}')

		await waitFor(() => {
			expect(rowSplitShare(), '338 px of the 944 px Panes box').toBeCloseTo(35.81, 0)
		})
	})

	it('resets a divider whose drag would only land on the snapped share again', async () => {
		const user = userEvent.setup()
		await renderSettledAt(1200)
		await user.click(rowSeparator())
		await user.keyboard('{Home}')
		await waitFor(() => {
			expect(rowSplitShare(), '338 px of the 944 px Panes box').toBeCloseTo(35.81, 0)
		})

		await user.keyboard('{Home}')
		await tick()

		expect(rowSplitShare(), 'the refused drag leaves the snapped share').toBeCloseTo(35.81, 0)
	})

	it('keeps the split share on a tab switch', async () => {
		const user = userEvent.setup()
		await renderSettledAt(1200)

		await user.click(screen.getByRole('tab', { name: /GoFor/u }))

		expect(screen.getByRole('tab', { name: /GoFor/u })).toHaveAttribute('aria-selected', 'true')
		expect(rowSplitShare()).toBe(50)
	})

	it('snaps the ratios again when the host narrows', async () => {
		const user = userEvent.setup()
		const container = await renderSettledAt(1200)
		await user.click(rowSeparator())
		await user.keyboard('{Home}')
		await waitFor(() => {
			expect(rowSplitShare(), '338 px of the 944 px Panes box').toBeCloseTo(35.81, 0)
		})

		container.style.width = '1000px'

		await waitFor(() => {
			expect(rowSplitShare(), '338 px of the 744 px Panes box').toBeCloseTo(45.43, 0)
		})
	})

	it('snaps a divider between stacked rows to the height of its pane minimum', async () => {
		const user = userEvent.setup()
		await renderSettledAt(1200)

		await user.click(columnSeparator())
		await user.keyboard('{Home}')

		await waitFor(() => {
			expect(columnSplitShare(), '171 px of the 684 px Panes box').toBeCloseTo(25, 0)
		})
	})

	it('stops a floating window shrinking under the minimum of its content', async () => {
		const user = userEvent.setup()
		await renderSettledAt(1200)
		const float = document.querySelector<HTMLElement>('[data-float-entry]')
		if (!float) throw new Error('No float window')
		float.focus()

		await user.keyboard('{Alt>}{ArrowLeft}{/Alt}')

		expect(float.style.width, 'the 338 px IsMoving minimum').toBe('338px')
	})

	it('drops the panes of a resource that leaves the machine and keeps the rest', async () => {
		const user = userEvent.setup()
		await renderSettledAt(1200)
		await pickWidget(user, 'motor-2', 'QuickMove')
		await waitFor(() => {
			expect(paneIds()).toContain('rdk:component:motor/motor-2::quickMove')
		})
		expect(paneIds()).toContain('rdk:component:motor/motor-1::quickMove')

		machineResources.current = DEFAULT_RESOURCE_STATUSES.filter(
			({ name }) => name?.name !== 'motor-1'
		)

		await waitFor(() => {
			expect(paneIds().filter((id) => id?.includes('motor-1'))).toEqual([])
		})
		expect(paneIds()).toContain('rdk:component:motor/motor-2::quickMove')
	})
})
