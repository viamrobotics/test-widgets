import { render, screen } from '@testing-library/svelte'
import { ServoClient } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../IsMovingWidget.svelte'

function renderSubject() {
	return render(Subject, {
		props: { partID: 'test-part', resourceName: 'test-servo' },
	})
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Servo IsMoving widget', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('reads isMoving from its servo and shows the answer', () => {
		stageQuery(ServoClient, 'isMoving', { data: true })

		renderSubject()

		expect(queryRequest('isMoving')).toMatchObject({
			clientClass: ServoClient,
			partID: 'test-part',
			name: 'test-servo',
		})
		expect(screen.getByText('Moving')).toHaveRole('status')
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
