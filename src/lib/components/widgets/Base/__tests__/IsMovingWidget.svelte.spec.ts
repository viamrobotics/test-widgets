import { render, screen } from '@testing-library/svelte'
import { BaseClient } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../IsMovingWidget.svelte'

function renderSubject() {
	return render(Subject, {
		props: { partID: 'test-part', resourceName: 'test-base' },
	})
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Base IsMoving widget', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('reads isMoving from its base and shows the answer', () => {
		stageQuery(BaseClient, 'isMoving', { data: true })

		renderSubject()

		expect(queryRequest('isMoving')).toMatchObject({
			clientClass: BaseClient,
			partID: 'test-part',
			name: 'test-base',
		})
		expect(screen.getByText('Moving')).toHaveRole('status')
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
