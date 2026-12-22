import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { ServoClient } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../GetPositionWidget.svelte'

function renderSubject() {
	return render(Subject, {
		props: { partID: 'test-part', resourceName: 'test-servo' },
	})
}

function positionText() {
	return screen.getByRole('group', { name: 'Position' }).textContent.trim()
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Servo GetPosition widget', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('reads the position as whole degrees with the degree unit', () => {
		stageQuery(ServoClient, 'getPosition', { data: 90.4 })

		renderSubject()

		expect(positionText()).toBe('90 °')
	})

	it('draws a busy loading bar and a dash position while the first read is in flight', () => {
		renderSubject()

		expect(screen.getByRole('progressbar')).toHaveAccessibleName('Loading')
		expect(screen.getByRole('group', { name: 'Position' }).closest('[aria-busy]')).toHaveAttribute(
			'aria-busy',
			'true'
		)

		expect(screen.getByRole('group', { name: 'Position' })).toHaveTextContent('-')
	})

	it('reads a dash while the query has failed and no position arrived', () => {
		stageQuery(ServoClient, 'getPosition', { error: new Error('servo position unavailable') })

		renderSubject()

		expect(positionText()).toBe('-')
	})

	it('polls getPosition every second by default', () => {
		renderSubject()

		expect(queryRequest('getPosition').options.refetchInterval).toBe(1000)
	})

	it('stops polling on Pause', async () => {
		stageQuery(ServoClient, 'getPosition', { data: 90 })
		renderSubject()

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(queryRequest('getPosition').options.refetchInterval).toBe(false)
	})

	it('refetches on Refresh', async () => {
		stageQuery(ServoClient, 'getPosition', { data: 90 })
		renderSubject()
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		const before = queryRequest('getPosition').fetches

		await userEvent.click(screen.getByRole('button', { name: 'Refresh' }))

		expect(queryRequest('getPosition').fetches, 'fetches after Refresh').toBe(before + 1)
	})

	it('keeps a paused rate for this servo across a remount', async () => {
		stageQuery(ServoClient, 'getPosition', { data: 90 })
		const first = renderSubject()
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		first.unmount()

		renderSubject()

		expect(screen.getByText('Paused')).toBeInTheDocument()
	})

	it("shows the query error in the section's error indicator", async () => {
		stageQuery(ServoClient, 'getPosition', { error: new Error('servo position unavailable') })

		renderSubject()
		await fireEvent.focusIn(
			screen.getByRole('button', { name: 'GetPosition: 1 error, copy to clipboard' })
		)

		expect(screen.getByText(/servo position unavailable/iu)).toBeInTheDocument()
	})
})

describe('Servo GetPosition widget in a pane', () => {
	it('does not scroll horizontally', async () => {
		stageQuery(ServoClient, 'getPosition', { data: 359.987_65 })

		const { pane, root } = await renderInPane(Subject, { resourceName: 'test-servo' })

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
