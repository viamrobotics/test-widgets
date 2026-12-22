import { render, screen } from '@testing-library/svelte'
import { ArmClient } from '@viamrobotics/sdk'
import { renderInPane } from '#lib/components/__tests__/fixtures/render-in-pane.js'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../IsMovingWidget.svelte'

function renderSubject() {
	return render(Subject, {
		props: { partID: 'test-part', resourceName: 'test-arm' },
	})
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Arm IsMoving widget', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('reads isMoving from its arm and shows the answer', () => {
		stageQuery(ArmClient, 'isMoving', { data: true })

		renderSubject()

		expect(queryRequest('isMoving')).toMatchObject({
			clientClass: ArmClient,
			partID: 'test-part',
			name: 'test-arm',
		})
		expect(screen.getByText('Moving')).toHaveRole('status')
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
