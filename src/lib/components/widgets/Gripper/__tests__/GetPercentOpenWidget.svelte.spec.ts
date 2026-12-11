import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { GripperClient, GripperProperties } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../GetPercentOpenWidget.svelte'

function renderSubject() {
	render(Subject, { props: { partID: 'test-part', resourceName: 'test-gripper' } })
}

function stageSupport(percentOpenSupported: boolean) {
	stageQuery(GripperClient, 'getProperties', {
		data: new GripperProperties({ percentOpenSupported }),
	})
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Gripper GetPercentOpen widget', () => {
	beforeEach(() => {
		localStorage.clear()
		stageSupport(true)
		stageQuery(GripperClient, 'getPercentOpen', { data: 0.42 })
	})

	it('reads the live opening as a percent', () => {
		renderSubject()

		expect(screen.getByRole('group', { name: 'Percent open' })).toHaveTextContent('42 %')
	})

	it.each([
		{ case: 'the gripper does not support percent open', stage: () => stageSupport(false) },
		{
			case: 'getProperties fails',
			stage: () =>
				stageQuery(GripperClient, 'getProperties', { error: new Error('unimplemented') }),
		},
	])('shows the unsupported hint and reads nothing when $case', ({ stage }) => {
		stage()

		renderSubject()

		expect(screen.getByText('This gripper does not support percent open.')).toBeInTheDocument()
		expect(queryRequest('getPercentOpen').options.enabled).toBe(false)
	})

	it('stops polling getPercentOpen on Pause', async () => {
		renderSubject()

		await userEvent.click(screen.getByRole('button', { name: 'Pause' }))

		expect(queryRequest('getPercentOpen').options.refetchInterval).toBe(false)
	})

	it("shows the read's error in the section's indicator", () => {
		stageQuery(GripperClient, 'getPercentOpen', { error: new Error('gripper unreachable') })

		renderSubject()

		expect(
			screen.getByRole('button', { name: 'GetPercentOpen: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})
})
