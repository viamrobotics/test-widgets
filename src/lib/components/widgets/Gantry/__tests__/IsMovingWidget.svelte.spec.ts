import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { GantryClient } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Subject from '../IsMovingWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const renderSubject = () =>
	render(Subject, {
		props: { partID: 'test-part', resourceName: 'test-gantry' },
	})

describe('Gantry IsMoving widget', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('reads isMoving for its gantry and keeps a paused rate under gantry/isMoving across a remount', async () => {
		stageQuery(GantryClient, 'isMoving', { data: true })
		const first = renderSubject()
		expect(queryRequest('isMoving')).toMatchObject({ partID: 'test-part', name: 'test-gantry' })
		expect(screen.getByText('Moving')).toHaveRole('status')
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		first.unmount()

		renderSubject()

		expect(screen.getByText('Paused')).toBeInTheDocument()
		expect(queryRequest('isMoving').options.refetchInterval, 'the remounted query').toBe(false)
	})
})

describe('Gantry IsMoving widget in a 320 px pane', () => {
	it('does not scroll horizontally while the gantry reports motion', async () => {
		stageQuery(GantryClient, 'isMoving', { data: true })

		const { pane, root } = await renderInPane(Subject)

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
