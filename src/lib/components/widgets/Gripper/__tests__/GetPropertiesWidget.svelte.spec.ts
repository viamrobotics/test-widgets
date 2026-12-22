import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { GripperClient, GripperProperties } from '@viamrobotics/sdk'
import {
	queryRequest,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../GetPropertiesWidget.svelte'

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

describe('Gripper GetProperties widget', () => {
	beforeEach(() => {
		localStorage.clear()
		stageSupport(true)
	})

	it.each([
		{ percentOpenSupported: true, text: 'Supported' },
		{ percentOpenSupported: false, text: 'Not supported' },
	])(
		'reads $text when percentOpenSupported is $percentOpenSupported',
		({ percentOpenSupported, text }) => {
			stageSupport(percentOpenSupported)

			renderSubject()

			expect(screen.getByRole('group', { name: 'Percent open' })).toHaveTextContent(text)
		}
	)

	it('reads getProperties once, without polling', () => {
		renderSubject()

		expect(queryRequest('getProperties').options.refetchInterval).toBe(false)
	})

	it('reads getProperties again on Refresh', async () => {
		renderSubject()
		const fetchesBefore = queryRequest('getProperties').fetches

		await userEvent.click(screen.getByRole('button', { name: 'Refresh properties' }))

		expect(queryRequest('getProperties').fetches).toBe(fetchesBefore + 1)
	})

	it("shows the read's error in the section's indicator", () => {
		stageQuery(GripperClient, 'getProperties', { error: new Error('unimplemented') })

		renderSubject()

		expect(
			screen.getByRole('button', { name: 'GetProperties: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})
})
