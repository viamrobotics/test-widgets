import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { MotorClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/__fixtures__/InWidgetsProvider.svelte'
import {
	mutationCall,
	mutationCalls,
	stageQuery,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { tick } from 'svelte'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../QuickMoveWidget.svelte'
import SetPower from '../SetPowerWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const PROPS = { partID: 'test-part', resourceName: 'test-motor' }

const renderSubject = (
	props: { maxRpm?: number; minPowerPct?: number; maxPowerPct?: number } = {}
) =>
	render(InWidgetsProvider, {
		props: {
			component: Subject,
			props: { ...PROPS, ...props },
		},
	})

let user: ReturnType<typeof userEvent.setup>

const press = async (name: RegExp) => {
	await user.pointer({
		target: screen.getByRole('button', { name }),
		keys: '[MouseLeft>]',
	})
}

const release = async () => {
	await user.pointer({ keys: '[/MouseLeft]' })
}

const methodsCalled = () => mutationCalls().map((call) => call.method)

const reportPosition = (positionReporting: boolean) => {
	stageQuery(MotorClient, 'getProperties', { data: { positionReporting } })
}

const rpmField = () => screen.getByRole('spinbutton', { name: /rpm/iu })

describe('Motor QuickMove control', () => {
	beforeEach(() => {
		user = userEvent.setup()
		reportPosition(false)
	})

	it('renders the Quick move heading', () => {
		renderSubject()

		expect(screen.getByRole('heading', { name: 'Quick move' })).toBeInTheDocument()
	})

	describe('before the properties arrive', () => {
		beforeEach(() => {
			stageQuery(MotorClient, 'getProperties', {})
		})

		it('draws a loading bar above busy hold controls', () => {
			renderSubject()

			expect(screen.getByRole('progressbar', { name: 'Loading' })).toBeInTheDocument()
			const forward = screen.getByRole('button', { name: /forward/iu })
			expect(forward.closest('[aria-busy]')).toHaveAttribute('aria-busy', 'true')
		})

		it('draws the RPM field once the motor reports its position', async () => {
			renderSubject()

			reportPosition(true)
			await tick()

			expect(rpmField()).toBeInTheDocument()
		})

		it('draws the Power slider once the motor reports no position', async () => {
			renderSubject()

			reportPosition(false)
			await tick()

			expect(screen.getByRole('slider', { name: /power/iu })).toBeInTheDocument()
		})
	})

	describe('on a motor that does not report its position', () => {
		it('sends forward power while Forward is held', async () => {
			renderSubject()

			await press(/forward/iu)

			expect(mutationCall('setPower').args).toEqual([0.5])
		})

		it('sends backward power while Backward is held', async () => {
			renderSubject()

			await press(/backward/iu)

			expect(mutationCall('setPower').args).toEqual([-0.5])
		})

		it('sends stop on release', async () => {
			renderSubject()
			await press(/forward/iu)
			await mutationCall('setPower').resolve()

			await release()

			await expect.poll(methodsCalled).toEqual(['setPower', 'stop'])
		})
	})

	it('sends stop on release only after the start call settles', async () => {
		renderSubject()
		await press(/forward/iu)

		await release()

		expect(methodsCalled(), 'the start call is still in flight').toEqual(['setPower'])
		await mutationCall('setPower').resolve()
		await expect.poll(methodsCalled).toEqual(['setPower', 'stop'])
	})

	it('still sends stop after a start call that fails', async () => {
		renderSubject()
		await press(/forward/iu)
		await release()

		await mutationCall('setPower').reject(new Error('motor refused to move'))

		await expect.poll(methodsCalled).toEqual(['setPower', 'stop'])
	})

	it('sends no stop when a held-back button is released while another call is in flight', async () => {
		render(InWidgetsProvider, { props: { component: [SetPower, Subject], props: PROPS } })
		await user.click(screen.getByRole('button', { name: 'Set power' }))

		await press(/forward/iu)
		await release()

		expect(methodsCalled()).toEqual(['setPower'])
	})

	describe('on a motor that reports its position', () => {
		beforeEach(() => {
			reportPosition(true)
		})

		it('shows an RPM field in place of Power', () => {
			renderSubject()

			expect(rpmField()).toHaveValue(10)
			expect(screen.queryByRole('slider')).not.toBeInTheDocument()
		})

		it('sends the RPM while Forward is held', async () => {
			renderSubject()

			await press(/forward/iu)

			expect(mutationCall('setRPM').args).toEqual([10])
		})

		it('sends the negative RPM while Backward is held', async () => {
			renderSubject()

			await press(/backward/iu)

			expect(mutationCall('setRPM').args).toEqual([-10])
		})

		it('sends stop on release', async () => {
			renderSubject()
			await press(/backward/iu)
			await mutationCall('setRPM').resolve()

			await release()

			await expect.poll(methodsCalled).toEqual(['setRPM', 'stop'])
		})
	})

	describe('error indicator', () => {
		it('shows a setPower error', async () => {
			renderSubject()
			await press(/forward/iu)

			await mutationCall('setPower').reject(new Error('motor refused to move'))

			expect(
				screen.getByRole('button', { name: 'Quick move: 1 error, copy to clipboard' })
			).toBeInTheDocument()
		})

		it('shows a setRPM error', async () => {
			reportPosition(true)
			renderSubject()
			await press(/forward/iu)

			await mutationCall('setRPM').reject(new Error('motor refused to move'))

			expect(
				screen.getByRole('button', { name: 'Quick move: 1 error, copy to clipboard' })
			).toBeInTheDocument()
		})

		it('shows a stop error', async () => {
			renderSubject()
			await press(/forward/iu)
			await mutationCall('setPower').resolve()
			await release()
			await expect.poll(methodsCalled).toEqual(['setPower', 'stop'])

			await mutationCall('stop').reject(new Error('motor refused to stop'))

			expect(
				screen.getByRole('button', { name: 'Quick move: 1 error, copy to clipboard' })
			).toBeInTheDocument()
		})
	})

	describe('host config props', () => {
		it('passes the power range to the slider for a motor without position', () => {
			renderSubject({ minPowerPct: 0.6, maxPowerPct: 0.9 })

			const slider = screen.getByRole('slider', { name: /power/iu })
			expect(slider).toHaveAttribute('min', '0.6')
			expect(slider).toHaveAttribute('max', '0.9')
		})

		describe('maxRpm on a motor that reports its position', () => {
			beforeEach(() => {
				reportPosition(true)
			})

			it('caps the RPM field at maxRpm', () => {
				renderSubject({ maxRpm: 5 })

				expect(rpmField()).toHaveAttribute('max', '5')
			})

			it('flags a value over maxRpm and names the limit', () => {
				renderSubject({ maxRpm: 5 })

				expect(screen.getByRole('alert')).toHaveTextContent(
					"RPM cannot exceed the motor's limit of 5."
				)
			})

			it('sends nothing for a value over maxRpm', async () => {
				renderSubject({ maxRpm: 5 })

				await press(/forward/iu)

				expect(methodsCalled()).toEqual([])
			})

			it('sends a value within maxRpm', async () => {
				renderSubject({ maxRpm: 5 })
				await user.clear(rpmField())
				await user.type(rpmField(), '4')

				await press(/forward/iu)

				expect(mutationCall('setRPM').args).toEqual([4])
			})

			it('ignores an invalid maxRpm', async () => {
				renderSubject({ maxRpm: 0 })

				await press(/forward/iu)

				expect(rpmField()).not.toHaveAttribute('max')
				expect(mutationCall('setRPM').args).toEqual([10])
			})
		})
	})
})
