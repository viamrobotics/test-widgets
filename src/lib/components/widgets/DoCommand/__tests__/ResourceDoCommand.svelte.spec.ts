import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { Struct } from '@viamrobotics/sdk'
import {
	mutationCall,
	resourceStatus,
	stageResourceStatuses,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { userEvent as browserUserEvent } from 'vitest/browser'

import Subject from '../ResourceDoCommand.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const execute = () => screen.getByRole('button', { name: 'Execute' })
const inputEditor = () => screen.getByRole('textbox', { name: 'Input' })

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

	it('starts from the input a host saved', async () => {
		stageResourceStatuses([resourceStatus({ name: 'my-arm', subtype: 'arm' })])
		render(Subject, { partID: 'part-id', resourceName: 'my-arm', initialInput: '{"saved": 1}' })

		await userEvent.click(execute())

		expect(mutationCall('doCommand').args).toEqual([Struct.fromJsonString('{"saved": 1}')])
	})

	it('reports each edit to the input so a host can save it', async () => {
		stageResourceStatuses([resourceStatus({ name: 'my-arm', subtype: 'arm' })])
		const onInputChange = vi.fn<(input: string) => void>()
		render(Subject, {
			partID: 'part-id',
			resourceName: 'my-arm',
			initialInput: '{"a": 1}',
			onInputChange,
		})

		await browserUserEvent.click(inputEditor())
		await browserUserEvent.keyboard('{End} ')

		await expect.poll(() => onInputChange.mock.lastCall).toEqual(['{"a": 1} '])
	})
})
