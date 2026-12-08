import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { GantryClient } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { ResourceTriplets } from '#lib/resource-triplet.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../IsMoving.svelte'

function renderSubject() {
	return render(Subject, {
		props: {
			client: GantryClient,
			partID: 'test-part',
			resourceName: 'test-gantry',
			api: ResourceTriplets.Gantry,
		},
	})
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('IsMoving', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it.each([
		{ data: true, state: 'Moving', success: true },
		{ data: false, state: 'Idle', success: false },
		{ data: undefined, state: '-', success: false },
	])('reads $state as a status while the read returns $data', ({ data, state, success }) => {
		stageQuery(GantryClient, 'isMoving', { data })

		renderSubject()

		const status = screen.getByText(state)
		expect(status).toHaveRole('status')
		expect(status.classList.contains('badge-success'), 'the success badge color').toBe(success)
	})

	it('keeps keyboard focus off the status', () => {
		stageQuery(GantryClient, 'isMoving', { data: true })
		renderSubject()
		const status = screen.getByText('Moving')

		status.focus()

		expect(document.activeElement).not.toBe(status)
	})

	it('draws the loading bar in a busy section and the state drawn while the first read is in flight', () => {
		renderSubject()

		expect(screen.getByRole('progressbar')).toHaveAccessibleName('Loading')
		expect(screen.getByRole('progressbar').closest('[aria-busy]')).toHaveAttribute(
			'aria-busy',
			'true'
		)

		expect(screen.getByText('-').closest('[aria-busy]')).toHaveAttribute('aria-busy', 'true')
	})

	it('reads - when the first read fails', () => {
		stageQuery(GantryClient, 'isMoving', { error: new Error('gantry unreachable') })

		renderSubject()

		expect(screen.getByText('-')).toHaveRole('status')
	})

	it('names the failed read in the IsMoving error indicator', () => {
		stageQuery(GantryClient, 'isMoving', { error: new Error('gantry unreachable') })

		renderSubject()

		expect(screen.getByRole('button', { name: /^IsMoving: / })).toHaveAccessibleName(
			'IsMoving: 1 error, copy to clipboard'
		)
	})

	it('stops asking for a poll after Pause', async () => {
		stageQuery(GantryClient, 'isMoving', { data: false })
		renderSubject()
		expect(queryRequest('isMoving').options.refetchInterval, 'before Pause').toBe(1000)

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(queryRequest('isMoving').options.refetchInterval, 'after Pause').toBe(false)
	})

	it('keeps a paused rate under gantry/isMoving across a remount', async () => {
		stageQuery(GantryClient, 'isMoving', { data: false })
		const first = renderSubject()
		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
		first.unmount()

		renderSubject()

		expect(queryRequest('isMoving').options.refetchInterval, 'the remounted query').toBe(false)
		expect(
			localStorage.getItem('control-card-refresh/test-part/test-gantry/gantry/isMoving'),
			'the stored rate'
		).toBe('false')
	})
})
