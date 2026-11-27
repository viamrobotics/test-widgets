import { screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { SwitchClient } from '@viamrobotics/sdk'
import {
	mutationCall,
	mutationCalls,
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { tick } from 'svelte'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Subject from '../PositionView.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const NUMBERED_TWENTY: [number, string[]] = [20, []]
const LABELED_THIRTEEN: [number, string[]] = [
	13,
	Array.from({ length: 13 }, (_, index) => `Level ${index}`),
]
const LABELED_THREE: [number, string[]] = [3, ['Off', 'On', 'Auto']]

const stagePositions = (positions: [number, string[]], position = 1) => {
	stageQuery(SwitchClient, 'getPosition', { data: position })
	stageQuery(SwitchClient, 'getNumberOfPositions', { data: positions })
}

const renderSubject = () => renderInPane(Subject, { resourceName: 'test-switch' })

const selectControl = () => screen.getByRole('combobox', { name: 'Position' })

const pick = async (name: string) => {
	await userEvent.click(await screen.findByRole('combobox', { name: 'Position' }))
	await userEvent.click(await screen.findByRole('option', { name }))
}

const nextResizePass = (node: HTMLElement) =>
	new Promise<void>((resolve) => {
		const observer = new ResizeObserver(() => {
			observer.disconnect()
			resolve()
		})
		observer.observe(node)
	})

const settleLayout = async (root: HTMLElement) => {
	await nextResizePass(root)
	await tick()
}

const expectStatus = async (text: string) => {
	await vi.waitFor(() => {
		expect(screen.getByTestId('status-line')).toHaveTextContent(text)
	})
}

describe('Switch position widget', () => {
	beforeEach(() => {
		localStorage.clear()
		stagePositions(NUMBERED_TWENTY)
	})

	it('polls the position every second', async () => {
		await renderSubject()

		expect(queryRequest('getPosition').options.refetchInterval).toBe(1000)
	})

	it('reads the count once, without polling', async () => {
		await renderSubject()

		const request = queryRequest('getNumberOfPositions')
		expect(request.args).toBeUndefined()
		expect(request.options.refetchInterval).toBeUndefined()
		expect(request.fetches).toBe(1)
	})

	it('stops polling on Pause', async () => {
		await renderSubject()

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(queryRequest('getPosition').options.refetchInterval).toBe(false)
	})

	it('refetches the position on Refresh', async () => {
		await renderSubject()
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		const fetchesBefore = queryRequest('getPosition').fetches

		await userEvent.click(screen.getByRole('button', { name: 'Refresh' }))

		expect(queryRequest('getPosition').fetches).toBe(fetchesBefore + 1)
	})

	it('draws the progress bar in a busy section and no control before the first position read', async () => {
		stageQuery(SwitchClient, 'getPosition', {})

		await renderSubject()

		const bar = screen.getByRole('progressbar', { name: 'Loading' })
		expect(bar.closest('[aria-busy]')).toHaveAttribute('aria-busy', 'true')
		expect(screen.queryByRole('combobox', { name: 'Position' })).not.toBeInTheDocument()
		expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument()
	})

	it('draws the progress bar in a busy section and no control before the count read', async () => {
		stageQuery(SwitchClient, 'getNumberOfPositions', {})

		await renderSubject()

		const bar = screen.getByRole('progressbar', { name: 'Loading' })
		expect(bar.closest('[aria-busy]')).toHaveAttribute('aria-busy', 'true')
		expect(screen.queryByRole('combobox', { name: 'Position' })).not.toBeInTheDocument()
		expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument()
	})

	it('sends SetPosition with the picked index', async () => {
		await renderSubject()

		await pick('12')

		expect(mutationCalls()).toHaveLength(1)
		expect(mutationCall('setPosition').args).toEqual([12])
	})

	it('refetches the position once SetPosition succeeds', async () => {
		await renderSubject()
		await pick('12')
		const fetchesBefore = queryRequest('getPosition').fetches

		await mutationCall('setPosition').resolve()

		await vi.waitFor(() => {
			expect(queryRequest('getPosition').fetches).toBe(fetchesBefore + 1)
		})
	})

	it('reads Sending with the index while an unlabeled position is in flight', async () => {
		await renderSubject()

		await pick('12')

		await expectStatus('Sending 12.')
	})

	it('reads Sending with the label while a labeled position is in flight', async () => {
		stagePositions(LABELED_THIRTEEN)
		await renderSubject()

		await pick('Level 12')

		await expectStatus('Sending Level 12.')
	})

	it('reads Set to with the index once an unlabeled position is set', async () => {
		await renderSubject()
		await pick('12')

		await mutationCall('setPosition').resolve()

		await expectStatus('Set to 12.')
	})

	it('drops a second pick while one is in flight', async () => {
		await renderSubject()
		await pick('12')

		await userEvent.click(selectControl())

		expect(selectControl()).toHaveAttribute('aria-disabled', 'true')
		expect(mutationCalls()).toHaveLength(1)
	})

	it('says Set position failed when the call fails', async () => {
		await renderSubject()
		await pick('12')

		await mutationCall('setPosition').reject(new Error('switch unreachable'))

		await expectStatus('Set position failed')
	})

	it('takes another pick after the call fails', async () => {
		await renderSubject()
		await pick('12')
		await mutationCall('setPosition').reject(new Error('switch refused'))
		await vi.waitFor(() => {
			expect(selectControl()).not.toHaveAttribute('aria-disabled')
		})

		await pick('3')

		expect(mutationCalls()).toHaveLength(2)
		expect(mutationCall('setPosition').args).toEqual([3])
	})

	it.each([
		{
			failure: 'query',
			arrange: async () => {
				stageQuery(SwitchClient, 'getPosition', { error: new Error('switch unreachable') })
				await renderSubject()
			},
		},
		{
			failure: 'count query',
			arrange: async () => {
				stageQuery(SwitchClient, 'getNumberOfPositions', {
					error: new Error('switch unreachable'),
				})
				await renderSubject()
			},
		},
		{
			failure: 'set position call',
			arrange: async () => {
				await renderSubject()
				await pick('12')
				await mutationCall('setPosition').reject(new Error('switch refused'))
			},
		},
	])("shows a failing $failure in the section's error indicator", async ({ arrange }) => {
		await arrange()

		expect(
			screen.getByRole('button', { name: 'SetPosition: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})
})

describe('Switch position widget in a 320 px pane', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('draws 3 labeled positions as the toggle group', async () => {
		stagePositions(LABELED_THREE)

		const { root } = await renderSubject()
		await settleLayout(root)

		expect(await screen.findByRole('radiogroup', { name: 'Position' })).toBeInTheDocument()
		expect(screen.getAllByRole('radio')).toHaveLength(3)
		expect(screen.queryByRole('combobox', { name: 'Position' })).not.toBeInTheDocument()
	})

	it.each([
		{ dataset: '3 labeled positions', positions: LABELED_THREE, role: 'radiogroup' },
		{ dataset: '20 numbered positions', positions: NUMBERED_TWENTY, role: 'combobox' },
	])('does not scroll horizontally with $dataset', async ({ positions, role }) => {
		stagePositions(positions)

		const { pane, root } = await renderSubject()
		await settleLayout(root)
		await screen.findByRole(role, { name: 'Position' })

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
