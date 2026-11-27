import { render, screen, within } from '@testing-library/svelte'
import { RobotClient } from '@viamrobotics/sdk'
import { stubRobotClient } from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from './LiveOrPollingVideo.spec.svelte'

vi.mock('@viamrobotics/svelte-sdk', async () => ({
	...(await import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')),
	createStreamClient: vi.fn(),
}))

const partID = 'test-part'
const resourceName = 'test-camera'
const error = new Error('no node found')

const section = () => {
	const found = screen.getByRole('heading', { name: 'Feed' }).closest('section')
	if (!found) throw new Error('No section around the Feed heading')
	return within(found)
}

describe('SectionErrorReporterReset', () => {
	beforeEach(() => {
		stubRobotClient(new RobotClient())
	})

	it('keeps an error under it off the section indicator', () => {
		render(Subject, {
			props: { partID, resourceName, error, inSection: true, resetsSectionErrors: true },
		})

		expect(section().getByRole('button', { name: 'No errors' })).toBeInTheDocument()
	})

	it('draws an error under it on the spot where it occurs', async () => {
		render(Subject, {
			props: { partID, resourceName, error, inSection: true, resetsSectionErrors: true },
		})

		expect(await screen.findByText('Error: no node found')).toBeInTheDocument()
		expect(screen.getByRole('button', { name: 'Copy error' })).toBeInTheDocument()
	})

	it('lets the same error reach the section indicator without it', () => {
		render(Subject, {
			props: { partID, resourceName, error, inSection: true, resetsSectionErrors: false },
		})

		expect(
			section().getByRole('button', { name: '1 error, copy to clipboard' })
		).toBeInTheDocument()
		expect(screen.queryByRole('button', { name: 'Copy error' })).not.toBeInTheDocument()
	})
})
