import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { Struct } from '@viamrobotics/sdk'
import { executeButton } from '#lib/components/__tests__/fixtures/locators.js'
import {
	mutationCall,
	resourceStatus,
	stageResourceStatuses,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { flushSync, mount, unmount } from 'svelte'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { userEvent as browserUserEvent } from 'vitest/browser'

import Subject from '../ResourceDoCommand.svelte'
import { inputEditor } from './fixtures/do-command-input-editor'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('ResourceDoCommand', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('draws DoCommand for the resource its status names', async () => {
		stageResourceStatuses([
			resourceStatus({ name: 'other-arm', subtype: 'arm' }),
			resourceStatus({ name: 'my-arm', subtype: 'arm' }),
		])

		render(Subject, { partID: 'part-id', resourceName: 'my-arm' })

		await userEvent.click(executeButton())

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

	it('starts from the input a host saved', async () => {
		stageResourceStatuses([resourceStatus({ name: 'my-arm', subtype: 'arm' })])
		render(Subject, { partID: 'part-id', resourceName: 'my-arm', input: '{"saved": 1}' })

		await userEvent.click(executeButton())

		expect(mutationCall('doCommand').args).toEqual([Struct.fromJsonString('{"saved": 1}')])
	})

	it('writes each edit to the input a host binds', async () => {
		stageResourceStatuses([resourceStatus({ name: 'my-arm', subtype: 'arm' })])
		let input = $state('{"a": 1}')
		const component = mount(Subject, {
			target: document.body,
			props: {
				partID: 'part-id',
				resourceName: 'my-arm',
				get input() {
					return input
				},
				set input(value: string) {
					input = value
				},
			},
		})
		flushSync()

		await browserUserEvent.click(inputEditor())
		await browserUserEvent.keyboard('{End} ')

		await expect.poll(() => input).toBe('{"a": 1} ')
		void unmount(component)
	})
})
