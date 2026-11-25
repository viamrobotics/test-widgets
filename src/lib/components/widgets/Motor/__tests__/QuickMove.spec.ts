import type { ComponentProps } from 'svelte'

import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../QuickMove.svelte'

describe('Motor QuickMove', () => {
	let user: ReturnType<typeof userEvent.setup>
	let setPower: (power: number) => void
	let onRelease: () => void

	beforeEach(() => {
		user = userEvent.setup()
		setPower = vi.fn()
		onRelease = vi.fn()
	})

	const renderSubject = (props: Partial<ComponentProps<typeof Subject>> = {}) =>
		render(Subject, {
			setPower,
			onRelease,
			...props,
		})

	const power = () => screen.getByRole('slider', { name: /power/iu })

	const holdForward = async () => {
		await user.pointer({
			target: screen.getByRole('button', { name: /forward/iu }),
			keys: '[MouseLeft>]',
		})
	}

	it('calls setPower with positive value on forward button mousedown', async () => {
		renderSubject()

		await holdForward()

		expect(setPower).toHaveBeenCalledWith(0.5)
		expect(onRelease).not.toHaveBeenCalled()
	})

	it('calls setPower with negative value on backward button mousedown', async () => {
		renderSubject()

		const backwardButton = screen.getByRole('button', { name: /backward/iu })
		await user.pointer({ target: backwardButton, keys: '[MouseLeft>]' })

		expect(setPower).toHaveBeenCalledWith(-0.5)
	})

	it('sends power once and releases once for one pointer press and release', async () => {
		renderSubject()

		await holdForward()
		await user.pointer({ keys: '[/MouseLeft]' })

		expect(vi.mocked(setPower).mock.calls).toEqual([[0.5]])
		expect(onRelease).toHaveBeenCalledTimes(1)
	})

	it('sends the power the slider was moved to', async () => {
		renderSubject()
		await fireEvent.input(power(), { target: { value: '0.8' } })

		await holdForward()

		expect(setPower).toHaveBeenCalledWith(0.8)
	})

	describe('power range props', () => {
		it('spans 0 to 1 with the props absent', () => {
			renderSubject()

			expect(power()).toHaveAttribute('min', '0')
			expect(power()).toHaveAttribute('max', '1')
		})

		it('spans the slider over the given range', () => {
			renderSubject({ minPowerPct: 0.6, maxPowerPct: 0.9 })

			expect(power()).toHaveAttribute('min', '0.6')
			expect(power()).toHaveAttribute('max', '0.9')
		})

		it('clamps the starting value up to a minimum above it', async () => {
			renderSubject({ minPowerPct: 0.6, maxPowerPct: 0.9 })

			await holdForward()

			expect(setPower).toHaveBeenCalledWith(0.6)
		})

		it('clamps the starting value down to a maximum below it', async () => {
			renderSubject({ maxPowerPct: 0.3 })

			await user.pointer({
				target: screen.getByRole('button', { name: /backward/iu }),
				keys: '[MouseLeft>]',
			})

			expect(setPower).toHaveBeenCalledWith(-0.3)
		})

		it('clamps the power again when the range changes after render', async () => {
			const { rerender } = renderSubject({ minPowerPct: 0.1, maxPowerPct: 0.9 })

			await rerender({ minPowerPct: 0.6, maxPowerPct: 0.9 })
			await holdForward()

			expect(setPower).toHaveBeenCalledWith(0.6)
		})

		it('ignores an invalid pair and keeps the full range', async () => {
			renderSubject({ minPowerPct: 0.8, maxPowerPct: 0.4 })

			expect(power()).toHaveAttribute('min', '0')
			expect(power()).toHaveAttribute('max', '1')

			await holdForward()

			expect(setPower).toHaveBeenCalledWith(0.5)
		})
	})
})
