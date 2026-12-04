import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { BaseClient } from '@viamrobotics/sdk'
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
		props: { partID: 'test-part', resourceName: 'test-base' },
	})

describe('Base IsMoving widget', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('reads isMoving from the base and keeps its paused rate under base/isMoving across a remount', async () => {
		stageQuery(BaseClient, 'isMoving', { data: true })
		const first = renderSubject()
		expect(screen.getByText('Moving')).toHaveRole('status')
		expect(queryRequest('isMoving')).toMatchObject({ name: 'test-base', partID: 'test-part' })
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		first.unmount()

		renderSubject()

		expect(queryRequest('isMoving').options.refetchInterval, 'the remounted query').toBe(false)
		expect(
			localStorage.getItem('control-card-refresh/test-part/test-base/base/isMoving'),
			'the stored rate'
		).toBe('false')
	})
})

describe('Base IsMoving widget in a 320 px pane', () => {
	it('does not scroll horizontally', async () => {
		stageQuery(BaseClient, 'isMoving', { data: true })

		const { pane, root } = await renderInPane(Subject)

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
