import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import {
	mutationCall,
	resourceStatus,
	stageResourceStatuses,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import Subject from '../ResourceDoCommand.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const execute = () => screen.getByRole('button', { name: 'Execute' })

describe('ResourceDoCommand', () => {
	it('draws DoCommand for the resource its status names', async () => {
		stageResourceStatuses([
			resourceStatus({ name: 'other-arm', subtype: 'arm' }),
			resourceStatus({ name: 'my-arm', subtype: 'arm' }),
		])
		render(Subject, { partID: 'part-id', resourceName: 'my-arm' })

		await userEvent.click(execute())

		expect(mutationCall('doCommand').name).toBe('my-arm')
	})

	it('draws nothing when no status names the resource', () => {
		stageResourceStatuses([resourceStatus({ name: 'other-arm', subtype: 'arm' })])
		render(Subject, { partID: 'part-id', resourceName: 'my-arm' })

		expect(screen.queryByRole('button', { name: 'Execute' })).not.toBeInTheDocument()
	})

	it('draws nothing while the part lists no statuses', () => {
		render(Subject, { partID: 'part-id', resourceName: 'my-arm' })

		expect(screen.queryByRole('button', { name: 'Execute' })).not.toBeInTheDocument()
	})
})
