import { render, screen } from '@testing-library/svelte'
import { MotorClient } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../IsMovingWidget.svelte'

function renderSubject() {
	return render(Subject, {
		props: { partID: 'test-part', resourceName: 'test-motor' },
	})
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Motor IsMoving widget', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('reads isMoving from its motor and shows the answer', () => {
		stageQuery(MotorClient, 'isMoving', { data: true })

		renderSubject()

		expect(queryRequest('isMoving')).toMatchObject({
			clientClass: MotorClient,
			partID: 'test-part',
			name: 'test-motor',
		})
		expect(screen.getByText('Moving')).toHaveRole('status')
	})
})

describe('Motor IsMoving widget in a 320 px pane', () => {
	beforeEach(() => {
		localStorage.clear()
		stageQuery(MotorClient, 'isMoving', { data: true })
	})

	it('fits the Moving badge without scrolling', async () => {
		const { pane, root } = await renderInPane(Subject)

		expect(screen.getByText('Moving')).toBeVisible()
		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
