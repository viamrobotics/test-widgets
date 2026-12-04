import { fireEvent, render, screen } from '@testing-library/svelte'
import { SwitchClient } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Subject from '../GetNumberOfPositionsWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const renderSubject = () =>
	render(Subject, {
		props: { partID: 'test-part', resourceName: 'test-switch' },
	})

describe('Switch GetNumberOfPositions widget', () => {
	beforeEach(() => {
		stageQuery(SwitchClient, 'getNumberOfPositions', { data: [3, ['Low', 'Medium', 'High']] })
	})

	it('reads the count and each label by index', () => {
		renderSubject()

		expect(screen.getByRole('group', { name: 'Positions' })).toHaveTextContent('3')
		expect(screen.getByRole('group', { name: '0' })).toHaveTextContent('Low')
		expect(screen.getByRole('group', { name: '1' })).toHaveTextContent('Medium')
		expect(screen.getByRole('group', { name: '2' })).toHaveTextContent('High')
	})

	it('reads the count alone when the switch has no labels', () => {
		stageQuery(SwitchClient, 'getNumberOfPositions', { data: [8, []] })

		renderSubject()

		expect(screen.getByRole('group', { name: 'Positions' })).toHaveTextContent('8')
		expect(screen.getAllByRole('group')).toHaveLength(1)
	})

	it('reads once, without polling', () => {
		renderSubject()

		const request = queryRequest('getNumberOfPositions')
		expect(request.options.refetchInterval).toBeUndefined()
		expect(request.fetches).toBe(1)
	})

	it("shows a failing read in the section's error indicator", async () => {
		stageQuery(SwitchClient, 'getNumberOfPositions', { error: new Error('switch unreachable') })

		renderSubject()
		await fireEvent.focusIn(
			screen.getByRole('button', { name: 'GetNumberOfPositions: 1 error, copy to clipboard' })
		)

		expect(screen.getByText(/switch unreachable/iu)).toBeInTheDocument()
	})
})

describe('Switch GetNumberOfPositions widget in a 320 px pane', () => {
	it('does not scroll horizontally', async () => {
		stageQuery(SwitchClient, 'getNumberOfPositions', {
			data: [3, ['Low', 'A label long enough to wrap in a narrow pane', 'High']],
		})

		const { pane, root } = await renderInPane(Subject)

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
