import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { GenericComponentClient } from '@viamrobotics/sdk'
import { outputEditor } from '#lib/components/__tests__/fixtures/output-editor.js'
import {
	queryRequest,
	resourceStatus,
	stageQuery,
	stageResourceStatuses,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../GetStatus.svelte'
import ResourceGetStatus from '../ResourceGetStatus.svelte'

const generic = { namespace: 'rdk', type: 'component', subtype: 'generic', name: 'my-generic' }

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('GetStatus', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('shows the status the resource returns as pretty-printed JSON', async () => {
		stageQuery(GenericComponentClient, 'getStatus', { data: { state: 'ready' } })

		render(Subject, { partID: 'part-id', resource: generic })

		await expect.poll(() => outputEditor().textContent).toBe('{  "state": "ready"}')
	})

	it('polls once a second by default', () => {
		render(Subject, { partID: 'part-id', resource: generic })

		expect(queryRequest('getStatus').options.refetchInterval).toBe(1000)
	})

	it('stops polling after Pause', async () => {
		const user = userEvent.setup()
		render(Subject, { partID: 'part-id', resource: generic })

		await user.click(screen.getByRole('button', { name: 'Pause' }))

		expect(queryRequest('getStatus').options.refetchInterval).toBe(false)
	})

	it('sends a failed read to the section indicator', async () => {
		stageQuery(GenericComponentClient, 'getStatus', { error: new Error('status unavailable') })

		render(Subject, { partID: 'part-id', resource: generic })

		expect(
			await screen.findByRole('button', { name: 'GetStatus: 1 error, show details' })
		).toBeInTheDocument()
	})

	it('explains that a resource with no client in the UI has no GetStatus', () => {
		render(Subject, {
			partID: 'part-id',
			resource: { namespace: 'rdk', type: 'service', subtype: 'mlmodel', name: 'my-model' },
		})

		expect(screen.getByText(/GetStatus for rdk:service:mlmodel is not supported/u)).toBeVisible()
		expect(screen.queryByRole('textbox', { name: 'Output' })).not.toBeInTheDocument()
	})

	it('reads the status of the resource its standard props name', async () => {
		stageResourceStatuses([
			resourceStatus({ name: 'other-generic', subtype: 'generic' }),
			resourceStatus({ name: 'my-generic', subtype: 'generic' }),
		])

		render(ResourceGetStatus, { partID: 'part-id', resourceName: 'my-generic' })

		await expect.poll(() => queryRequest('getStatus').name).toBe('my-generic')
	})
})
