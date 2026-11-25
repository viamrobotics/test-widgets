import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { ArmClient } from '@viamrobotics/sdk'
import { renderInPane } from '#lib/components/__tests__/__fixtures__/render-in-pane.js'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../IsMovingWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const renderSubject = () =>
	render(Subject, {
		props: { partID: 'test-part', resourceName: 'test-arm' },
	})

describe('Arm IsMoving widget', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('reads isMoving for its arm and keeps a paused poll paused across a remount', async () => {
		stageQuery(ArmClient, 'isMoving', { data: false })
		const first = renderSubject()
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		first.unmount()

		renderSubject()

		expect(queryRequest('isMoving')).toMatchObject({
			partID: 'test-part',
			name: 'test-arm',
			options: { refetchInterval: false },
		})
	})
})

describe('Arm IsMoving widget in a pane', () => {
	beforeEach(() => {
		localStorage.clear()
		stageQuery(ArmClient, 'isMoving', { data: true })
	})

	it('does not scroll horizontally', async () => {
		const { pane, root } = await renderInPane(Subject, { resourceName: 'test-arm' })

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
