import type { ComponentProps } from 'svelte'

import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { isWholeOnRowOf } from '#lib/components/__tests__/fixtures/is-whole-on-row-of.js'
import { renderInPane } from '#lib/components/__tests__/fixtures/render-in-pane.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../MoveOnMap.svelte'
import { endPositionField } from './fixtures/end-position-field.ts'

const moveOnMap = vi.fn()

const stopPlan = vi.fn()

let user: ReturnType<typeof userEvent.setup>

function planDeviationField() {
	return screen.getByRole('spinbutton', { name: 'Plan deviation' })
}

function renderSubject(props: Partial<ComponentProps<typeof Subject>>) {
	return render(Subject, {
		moveOnMap,
		stopPlan,
		isMoving: false,
		isWaitingForPosition: false,
		statusText: '',
		isFailure: false,
		...props,
	})
}

beforeEach(() => {
	user = userEvent.setup()
})

describe('Slam move on map', () => {
	it('holds back execute without a destination', async () => {
		renderSubject({})

		const executeButton = screen.getByRole('button', { name: 'Execute' })
		await user.click(executeButton)

		expect(executeButton).toBeDisabled()
		expect(executeButton).not.toHaveAttribute('disabled')
		expect(executeButton).not.toHaveAttribute('aria-busy')
		expect(executeButton).toHaveAccessibleDescription('Enter an end position X and Y first.')
		expect(moveOnMap).not.toHaveBeenCalled()
	})

	it.each([
		{
			situation: 'X is cleared after both fields were set',
			props: { x: 1, y: 2 },
			act: async (typist: ReturnType<typeof userEvent.setup>) => {
				await typist.clear(endPositionField('X'))
			},
		},
		{
			situation: 'only X is typed',
			props: {},
			act: async (typist: ReturnType<typeof userEvent.setup>) => {
				await typist.type(endPositionField('X'), '1')
			},
		},
	])('holds back execute again once $situation', async ({ props, act }) => {
		renderSubject(props)
		await act(user)

		await user.click(screen.getByRole('button', { name: 'Execute' }))

		expect(moveOnMap).not.toHaveBeenCalled()
	})

	it('moves to the typed X and Y with the typed plan deviation', async () => {
		renderSubject({})

		await user.type(endPositionField('X'), '100')
		await user.type(endPositionField('Y'), '200')
		await user.type(planDeviationField(), '4')
		await user.click(screen.getByRole('button', { name: 'Execute' }))

		expect(moveOnMap).toHaveBeenCalledExactlyOnceWith({ x: 100, y: 200 }, 4)
	})

	it('moves to a destination set from outside with no plan deviation', async () => {
		renderSubject({ x: 1.5, y: -2 })

		await user.click(screen.getByRole('button', { name: 'Execute' }))

		expect(moveOnMap).toHaveBeenCalledExactlyOnceWith({ x: 1.5, y: -2 }, undefined)
	})

	it('sends no plan deviation again once the typed one is cleared', async () => {
		renderSubject({ x: 1, y: 2 })
		await user.type(planDeviationField(), '4')
		await user.clear(planDeviationField())

		await user.click(screen.getByRole('button', { name: 'Execute' }))

		expect(moveOnMap).toHaveBeenCalledExactlyOnceWith({ x: 1, y: 2 }, undefined)
	})

	it('holds back Execute with the wait reason while a move is in flight', async () => {
		renderSubject({ x: 1, y: 2, isMoving: true })

		const executeButton = screen.getByRole('button', { name: 'Execute' })
		await user.click(executeButton)

		expect(executeButton).toBeDisabled()
		expect(executeButton).not.toHaveAttribute('disabled')
		expect(executeButton).not.toHaveAttribute('aria-busy')
		expect(executeButton).toHaveAccessibleDescription('Wait for the move in flight to finish.')
		expect(moveOnMap).not.toHaveBeenCalled()
	})

	it('swaps the play icon for progress dots while a move is in flight', async () => {
		const { rerender } = renderSubject({ x: 1, y: 2 })
		const executeButton = screen.getByRole('button', { name: 'Execute' })
		expect(executeButton.querySelector('.progress-dots')).not.toBeInTheDocument()

		await rerender({ isMoving: true })

		expect(executeButton.querySelector('.progress-dots')).toBeInTheDocument()
	})

	it('holds back execute while the position loads', async () => {
		renderSubject({ x: 1, y: 2, isWaitingForPosition: true })

		const executeButton = screen.getByRole('button', { name: 'Execute' })
		await user.click(executeButton)

		expect(executeButton).toBeDisabled()
		expect(executeButton).not.toHaveAttribute('disabled')
		expect(executeButton).not.toHaveAttribute('aria-busy')
		expect(executeButton).toHaveAccessibleDescription('Waiting for position')
		expect(moveOnMap).not.toHaveBeenCalled()
	})

	it.each([
		{ state: 'idle', props: {} },
		{ state: 'a move is in flight', props: { x: 1, y: 2, isMoving: true } },
		{ state: 'the position loads', props: { x: 1, y: 2, isWaitingForPosition: true } },
	])('stops the plan while $state', async ({ props }) => {
		renderSubject(props)

		await user.click(screen.getByRole('button', { name: 'Stop' }))

		expect(stopPlan).toHaveBeenCalledOnce()
	})

	it('shows a failure whole on the row of its button', async () => {
		await renderInPane(Subject, {
			props: {
				moveOnMap,
				stopPlan,
				isMoving: false,
				isWaitingForPosition: false,
				statusText: 'Move on map failed',
				isFailure: true,
			},
		})

		expect(
			isWholeOnRowOf(
				screen.getByTestId('status-line'),
				screen.getByRole('button', { name: 'Execute' })
			)
		).toBe(true)
	})
})
