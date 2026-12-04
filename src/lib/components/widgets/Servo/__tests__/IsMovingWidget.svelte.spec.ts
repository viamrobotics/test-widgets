import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { ServoClient } from '@viamrobotics/sdk'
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
		props: { partID: 'test-part', resourceName: 'test-servo' },
	})

describe('Servo IsMoving widget', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('hands the SDK the servo client and the servo isMoving read, and keeps its paused rate across a remount', async () => {
		stageQuery(ServoClient, 'isMoving', { data: false })
		const first = renderSubject()
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		first.unmount()

		renderSubject()

		expect(queryRequest('isMoving'), 'the remounted read').toMatchObject({
			clientClass: ServoClient,
			partID: 'test-part',
			name: 'test-servo',
			options: { refetchInterval: false },
		})
	})

	it('refetches isMoving on Refresh', async () => {
		stageQuery(ServoClient, 'isMoving', { data: false })
		renderSubject()
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		const before = queryRequest('isMoving').fetches

		await userEvent.click(screen.getByRole('button', { name: 'Refresh' }))

		expect(queryRequest('isMoving').fetches, 'fetches after Refresh').toBe(before + 1)
	})
})

describe('Servo IsMoving widget in a pane', () => {
	it('does not scroll horizontally', async () => {
		stageQuery(ServoClient, 'isMoving', { data: true })

		const { pane, root } = await renderInPane(Subject, { resourceName: 'test-servo' })

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
