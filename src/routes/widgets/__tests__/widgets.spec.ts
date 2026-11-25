import { render, screen } from '@testing-library/svelte'
import { userEvent } from '@testing-library/user-event'
import { robotApi } from '@viamrobotics/sdk'
import { createRawSnippet } from 'svelte'
import { describe, expect, it, vi } from 'vitest'

import Subject from '../widgets.svelte'

const resourceStatus = (name: string, subtype = 'camera', type = 'component') => ({
	name: { name, namespace: 'rdk', type, subtype },
	state: robotApi.ResourceStatus_State.CONFIGURING,
	revision: '1',
	error: '',
})

const resourcesByPart: Record<string, ReturnType<typeof resourceStatus>[]> = {
	'part-a': [resourceStatus('cam-a1'), resourceStatus('cam-a2')],
	'part-b': [resourceStatus('cam-b1'), resourceStatus('cam-b2')],
	'part-m': [
		resourceStatus('cam-m1'),
		resourceStatus('data-m', 'data_manager', 'service'),
		resourceStatus('shell-m', 'shell', 'service'),
		resourceStatus('builtin', 'motion', 'service'),
	],
}

const sdk = vi.hoisted(() => ({ connection: 'connected', isPending: false }))

vi.mock('@viamrobotics/svelte-sdk', async (importOriginal) => ({
	...(await importOriginal<typeof import('@viamrobotics/svelte-sdk')>()),
	useConnectionStatus: () => ({
		get current() {
			return sdk.connection
		},
	}),
	useMachineStatus: (getPartID: () => string) => ({
		query: {
			get isPending() {
				return sdk.isPending
			},
			error: undefined,
		},
		get current() {
			return { resources: resourcesByPart[getPartID()] ?? [] }
		},
	}),
	useRobotClient: () => ({ current: undefined }),
	createRobotQuery: () => ({
		data: undefined,
		isLoading: false,
		isSuccess: false,
		isRefetching: false,
		fetchStatus: 'idle',
		error: null,
	}),
	createRobotMutation: () => ({
		mutate: vi.fn(),
		isPending: false,
		variables: undefined,
		error: null,
	}),
}))

vi.mock('#lib/components/widgets/OperationsAndSessions/OperationsAndSessions.svelte', () => ({
	default: () => {},
}))

vi.mock('../card-list-item.svelte', () => ({
	default: () => {},
	collapseAll: () => {},
	expandAll: () => {},
}))

const children = createRawSnippet(() => ({ render: () => '<div></div>' }))

describe('Widgets', () => {
	it('names the single card checkbox after its label', () => {
		render(Subject, { partID: 'part-a', urlHash: '', children })

		expect(screen.getByRole('checkbox', { name: /single card mode/iu })).toBeInTheDocument()
	})

	it('shows the full resource list again after switching machines in single card mode', async () => {
		const user = userEvent.setup()
		const { rerender } = render(Subject, { partID: 'part-a', urlHash: '', children })
		await user.click(screen.getByRole('checkbox', { name: /single card mode/iu }))
		await user.click(screen.getByRole('link', { name: /cam-a1/iu }))

		await rerender({ partID: 'part-b' })

		expect(screen.queryByText(/no resources on this part/iu)).not.toBeInTheDocument()
		expect(screen.getByRole('button', { name: /collapse all/iu })).toBeInTheDocument()
	})
})
