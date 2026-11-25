import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { MotorClient } from '@viamrobotics/sdk'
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
		props: { partID: 'test-part', resourceName: 'test-motor' },
	})

describe('Motor IsMoving widget', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('hands the IsMoving component the motor client, and keeps its poll rate under motor/isMoving across a remount', async () => {
		stageQuery(MotorClient, 'isMoving', { data: false })
		const first = renderSubject()
		expect(queryRequest('isMoving'), 'the isMoving read').toMatchObject({
			clientClass: MotorClient,
			name: 'test-motor',
			partID: 'test-part',
		})
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		first.unmount()

		renderSubject()

		expect(queryRequest('isMoving').options.refetchInterval, 'the remounted query').toBe(false)
		expect(
			localStorage.getItem('control-card-refresh/test-part/test-motor/motor/isMoving'),
			'the stored rate'
		).toBe('false')
	})
})

describe('Motor IsMoving widget in a 320 px pane', () => {
	beforeEach(() => {
		localStorage.clear()
		stageQuery(MotorClient, 'isMoving', { data: true })
	})

	it('fits the Moving badge and the poll control without scrolling', async () => {
		const { pane, root } = await renderInPane(Subject)

		expect(screen.getByText('Moving')).toBeVisible()
		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
