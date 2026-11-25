import { render, screen } from '@testing-library/svelte'
import { createResourceQuery } from '@viamrobotics/svelte-sdk'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../IsMovingWidget.svelte'

type QueryOptions = () => { refetchInterval: number | false }

const { queryState } = vi.hoisted(() => {
	const state: {
		data: boolean | undefined
		options: QueryOptions | undefined
		refetch: () => Promise<{ isError: boolean }>
	} = {
		data: undefined,
		options: undefined,
		refetch: async () => ({ isError: false }),
	}
	return { queryState: state }
})

vi.mock('@viamrobotics/sdk', () => ({
	GripperClient: class {},
}))

vi.mock('@viamrobotics/svelte-sdk', () => ({
	createResourceClient: vi.fn(() => ({ current: {} })),
	createResourceQuery: vi.fn((_client: unknown, _method: unknown, options: QueryOptions) => {
		queryState.options = options
		return {
			data: queryState.data,
			isLoading: queryState.data === undefined,
			isSuccess: queryState.data !== undefined,
			isError: false,
			error: null,
			refetch: queryState.refetch,
		}
	}),
}))

const renderSubject = () =>
	render(Subject, {
		props: { partID: 'test-part', resourceName: 'test-gripper' },
	})

const latestRefetchInterval = () => queryState.options?.().refetchInterval

describe('Gripper IsMoving widget', () => {
	beforeEach(() => {
		localStorage.clear()
		queryState.data = undefined
		vi.mocked(createResourceQuery).mockClear()
	})

	it('renders the IsMoving section heading', () => {
		renderSubject()

		expect(screen.getByRole('heading', { name: 'IsMoving' })).toBeInTheDocument()
	})

	it('shows the moving pill while the gripper reports motion', () => {
		queryState.data = true

		renderSubject()

		expect(screen.getByText('Moving')).toBeInTheDocument()
	})

	it('shows the idle pill while the gripper reports no motion', () => {
		queryState.data = false

		renderSubject()

		expect(screen.getByText('Idle')).toBeInTheDocument()
	})

	it('polls isMoving every second by default', () => {
		renderSubject()

		expect(latestRefetchInterval()).toBe(1000)
	})
})
