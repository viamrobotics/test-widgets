import { fireEvent, render, screen } from '@testing-library/svelte'
import { SwitchClient } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../GetPositionWidget.svelte'

const props = { partID: 'test-part', resourceName: 'test-switch' }

function renderSubject() {
	return render(Subject, { props })
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Switch GetPosition widget', () => {
	beforeEach(() => {
		localStorage.clear()
		stageQuery(SwitchClient, 'getPosition', { data: 1 })
	})

	it('reads the index GetPosition returns', () => {
		renderSubject()

		expect(screen.getByRole('group', { name: 'Position' }).textContent.trim()).toBe('1')
	})

	it('reads position 0', () => {
		stageQuery(SwitchClient, 'getPosition', { data: 0 })

		renderSubject()

		expect(screen.getByRole('group', { name: 'Position' }).textContent.trim()).toBe('0')
	})

	it('polls getPosition every 500 ms', () => {
		renderSubject()

		expect(queryRequest('getPosition').options.refetchInterval).toBe(500)
	})

	it("shows a failing read in the section's error indicator", async () => {
		stageQuery(SwitchClient, 'getPosition', { error: new Error('switch unreachable') })

		renderSubject()
		await fireEvent.focusIn(
			screen.getByRole('button', { name: 'GetPosition: 1 error, copy to clipboard' })
		)

		expect(screen.getByText(/switch unreachable/iu)).toBeInTheDocument()
	})
})

describe('Switch GetPosition widget in a 320 px pane', () => {
	it('does not scroll horizontally', async () => {
		stageQuery(SwitchClient, 'getPosition', { data: 123456789 })

		const { pane, root } = await renderInPane(Subject)

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
