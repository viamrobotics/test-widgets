import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { MotorClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import { statusLine, statusText } from '#lib/components/__tests__/fixtures/locators.js'
import {
	mutationCall,
	mutationMethods,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../MoveControl.svelte'
import SetPower from '../SetPowerWidget.svelte'
import { reportPosition } from './fixtures/report-position.js'
import { resetZeroButton } from './fixtures/reset-zero-button.js'
import { rpmField } from './fixtures/rpm-field.js'

const motorProps = { partID: 'test-part', resourceName: 'test-motor' }

const modes = [
	{
		mode: 'Relative',
		method: 'goFor',
		pending: 'Moving 1 rev at 10 RPM',
		finished: 'Moved 1 rev at 10 RPM',
		empty: 'Enter the number of revolutions to turn.',
	},
	{
		mode: 'Absolute',
		method: 'goTo',
		pending: 'Moving to 1 rev at 10 RPM',
		finished: 'Moved to 1 rev at 10 RPM',
		empty: 'Enter the target position in revolutions.',
	},
]

function renderSubject(props: { maxRpm?: number } = {}) {
	render(InWidgetsProvider, {
		props: {
			component: Subject,
			props: { ...motorProps, ...props },
		},
	})
}

function execute() {
	return screen.getByRole('button', { name: /^go (?:for|to)$/iu })
}

async function chooseMode(mode: string) {
	await userEvent.click(screen.getByRole('radio', { name: mode }))
}

async function typeRpm(value: string) {
	await userEvent.clear(rpmField())
	await userEvent.type(rpmField(), value)
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Motor Move control', () => {
	beforeEach(() => {
		reportPosition(true)
	})

	it('renders the Move heading', () => {
		renderSubject()

		expect(screen.getByRole('heading', { name: 'Move' })).toBeInTheDocument()
	})

	it('sends GoFor with the default RPM and revolutions in Relative mode', async () => {
		renderSubject()

		await userEvent.click(execute())

		expect(mutationCall('goFor').args).toEqual([10, 1])
	})

	it('names the button Go for in Relative mode and Go to in Absolute mode', async () => {
		renderSubject()

		expect(screen.getByRole('button', { name: 'Go for' })).toBeInTheDocument()

		await chooseMode('Absolute')

		expect(screen.getByRole('button', { name: 'Go to' })).toBeInTheDocument()
		expect(screen.queryByRole('button', { name: 'Go for' })).not.toBeInTheDocument()
	})

	it('relabels the distance field in Absolute mode', async () => {
		renderSubject()

		await chooseMode('Absolute')

		expect(screen.getByRole('spinbutton', { name: /target position/iu })).toBeInTheDocument()
		expect(screen.queryByRole('spinbutton', { name: /revolutions/iu })).not.toBeInTheDocument()
	})

	it('sends GoTo with the typed target in Absolute mode', async () => {
		renderSubject()
		await chooseMode('Absolute')
		const target = screen.getByRole('spinbutton', { name: /target position/iu })
		await userEvent.clear(target)
		await userEvent.type(target, '2.5')

		await userEvent.click(execute())

		expect(mutationCall('goTo').args).toEqual([10, 2.5])
	})

	it('carries the distance when the mode changes', async () => {
		renderSubject()
		const distance = screen.getByRole('spinbutton', { name: /revolutions/iu })
		await userEvent.clear(distance)
		await userEvent.type(distance, '2.5')

		await chooseMode('Absolute')

		expect(screen.getByRole('spinbutton', { name: /target position/iu })).toHaveValue(2.5)
	})

	it('sends ResetZeroPosition with offset 0 from Set as zero', async () => {
		renderSubject()

		await userEvent.click(resetZeroButton())

		expect(mutationCall('resetZeroPosition').args).toEqual([0])
	})

	it.each(modes)('names a pending $method in the status line', async ({ mode, pending }) => {
		renderSubject()
		await chooseMode(mode)

		await userEvent.click(execute())

		expect(statusText()).toBe(pending)
		expect(statusLine()).not.toHaveClass('text-danger-dark')
	})

	it('does not mark Go for busy while a move is pending', async () => {
		renderSubject()

		await userEvent.click(execute())

		expect(execute()).not.toHaveAttribute('aria-busy')
	})

	it.each(modes)(
		'writes the finished $method to the status line',
		async ({ mode, method, finished }) => {
			renderSubject()
			await chooseMode(mode)
			await userEvent.click(execute())

			await mutationCall(method).resolve()

			await expect.poll(statusText).toBe(finished)
		}
	)

	it.each(modes)(
		'writes Move failed to the status line when $method fails',
		async ({ mode, method }) => {
			renderSubject()
			await chooseMode(mode)
			await userEvent.click(execute())

			await mutationCall(method).reject(new Error('refused'))

			await expect.poll(statusText).toBe('Move failed')
			expect(statusLine()).toHaveClass('text-danger-dark')
		}
	)

	it('writes Zero set to the status line when Set as zero succeeds', async () => {
		renderSubject()
		await userEvent.click(resetZeroButton())

		await mutationCall('resetZeroPosition').resolve()

		await expect.poll(statusText).toBe('Zero set')
	})

	it('writes Set as zero failed to the status line when Set as zero fails', async () => {
		renderSubject()
		await userEvent.click(resetZeroButton())

		await mutationCall('resetZeroPosition').reject(new Error('refused'))

		await expect.poll(statusText).toBe('Set as zero failed')
		expect(statusLine()).toHaveClass('text-danger-dark')
	})

	it('clears the last result when the next move starts', async () => {
		renderSubject()
		await userEvent.click(execute())
		await mutationCall('goFor').resolve()
		await expect.poll(statusText).toBe('Moved 1 rev at 10 RPM')

		await userEvent.click(execute())

		expect(statusText()).toBe('Moving 1 rev at 10 RPM')
		expect(statusLine()).not.toHaveClass('text-danger-dark')
	})

	it.each(modes)(
		'raises an alert for an empty distance in the $mode field',
		async ({ mode, empty }) => {
			renderSubject()
			await chooseMode(mode)
			const distance = screen.getByRole('spinbutton', { name: /revolutions|target position/iu })

			await userEvent.clear(distance)

			expect(distance).toBeInvalid()
			expect(screen.getByRole('alert')).toHaveTextContent(empty)
			expect(distance).toHaveAccessibleDescription(expect.stringContaining(empty))
		}
	)

	it('raises an alert for an empty RPM', async () => {
		renderSubject()

		const rpmInput = screen.getByRole('spinbutton', { name: /rpm/iu })
		await userEvent.clear(rpmInput)

		expect(rpmInput).toBeInvalid()
		expect(screen.getByRole('alert')).toHaveTextContent('Enter an RPM of 0 or more.')
		expect(rpmInput).toHaveAccessibleDescription(
			expect.stringContaining('Enter an RPM of 0 or more.')
		)
	})

	it('raises an alert for a negative RPM', async () => {
		renderSubject()
		const rpmInput = screen.getByRole('spinbutton', { name: /rpm/iu })
		await userEvent.clear(rpmInput)

		await userEvent.type(rpmInput, '-5')

		expect(rpmInput).toBeInvalid()
		expect(screen.getByRole('alert')).toHaveTextContent('Enter an RPM of 0 or more.')
	})

	it('says why Go for is held back when the distance is empty, on focus', async () => {
		renderSubject()

		await userEvent.clear(screen.getByRole('spinbutton', { name: /revolutions/iu }))
		execute().focus()

		expect(execute()).toBeDisabled()
		expect(execute()).not.toHaveAttribute('disabled')
		expect(execute()).toHaveAccessibleDescription(
			"Enter the revolutions to turn and an RPM within the motor's limit."
		)
	})

	it('sends nothing with an empty distance', async () => {
		renderSubject()
		await userEvent.clear(screen.getByRole('spinbutton', { name: /revolutions/iu }))

		await userEvent.click(execute())

		expect(mutationMethods()).toEqual([])
	})

	describe('while a move is in flight', () => {
		beforeEach(async () => {
			renderSubject()
			await userEvent.click(execute())
		})

		it('says why Go for is held back, on focus', () => {
			execute().focus()

			expect(execute()).toBeDisabled()
			expect(execute()).not.toHaveAttribute('disabled')
			expect(execute()).toHaveAccessibleDescription('Wait for the motor move in flight to finish.')
		})

		it('says why Set as zero is held back, on focus', () => {
			resetZeroButton().focus()

			expect(resetZeroButton()).toBeDisabled()
			expect(resetZeroButton()).not.toHaveAttribute('disabled')
			expect(resetZeroButton()).toHaveAccessibleDescription(
				'Wait for the motor move in flight to finish.'
			)
		})

		it('sends no Set as zero', async () => {
			await userEvent.click(resetZeroButton())

			expect(mutationMethods()).toEqual(['goFor'])
		})
	})

	it('keeps the last status when another widget holds the motion group and Go for is pressed', async () => {
		render(InWidgetsProvider, { props: { component: [Subject, SetPower], props: motorProps } })
		await userEvent.click(resetZeroButton())
		await mutationCall('resetZeroPosition').resolve()
		await expect.poll(statusText).toBe('Zero set')
		await userEvent.click(screen.getByRole('button', { name: 'Set power' }))

		await userEvent.click(execute())

		expect(statusText()).toBe('Zero set')
	})

	it('shows no distance error while the distance is a number', () => {
		renderSubject()

		expect(screen.queryByText('Enter the number of revolutions to turn.')).not.toBeInTheDocument()
	})

	it('leaves the status line empty while idle', () => {
		renderSubject()

		expect(statusText()).toBe('')
	})

	it('draws a loading bar above busy fields before the properties arrive', () => {
		stageQuery(MotorClient, 'getProperties', {})

		renderSubject()

		expect(screen.getByRole('progressbar', { name: 'Loading' })).toBeInTheDocument()
		const [field] = screen.getAllByRole('spinbutton')
		expect(field.closest('[aria-busy]')).toHaveAttribute('aria-busy', 'true')
	})

	it('shows no position note before the properties arrive', () => {
		stageQuery(MotorClient, 'getProperties', {})

		renderSubject()

		expect(screen.queryByText('This motor does not report its position.')).not.toBeInTheDocument()
	})

	it('shows a note in place of the fields when the motor does not report its position', () => {
		reportPosition(false)

		renderSubject()

		expect(screen.getByText('This motor does not report its position.')).toBeVisible()
		expect(screen.queryByRole('button', { name: /^go (?:for|to)$/iu })).not.toBeInTheDocument()
		expect(screen.queryByRole('button', { name: 'Set as zero' })).not.toBeInTheDocument()
	})

	it("shows a call's error in the section's error indicator", async () => {
		renderSubject()
		await chooseMode('Absolute')
		await userEvent.click(execute())

		await mutationCall('goTo').reject(new Error('motor refused to move'))

		expect(screen.getByRole('button', { name: 'Move: 1 error, show details' })).toBeInTheDocument()
	})

	describe('maxRpm', () => {
		it('caps the RPM field at the limit', () => {
			renderSubject({ maxRpm: 20 })

			expect(rpmField()).toHaveAttribute('max', '20')
			expect(screen.queryByRole('alert')).not.toBeInTheDocument()
		})

		it('sends a value within the limit', async () => {
			renderSubject({ maxRpm: 20 })

			await userEvent.click(execute())

			expect(mutationCall('goFor').args).toEqual([10, 1])
		})

		it('flags a value over the limit', async () => {
			renderSubject({ maxRpm: 20 })

			await typeRpm('25')

			expect(rpmField()).toBeInvalid()
		})

		it('names the limit beside a value over it', async () => {
			renderSubject({ maxRpm: 20 })

			await typeRpm('25')

			expect(screen.getByRole('alert')).toHaveTextContent(
				"RPM cannot exceed the motor's limit of 20."
			)

			expect(rpmField()).toHaveAccessibleDescription(
				expect.stringContaining("RPM cannot exceed the motor's limit of 20.")
			)
		})

		it('never sends a value over the limit', async () => {
			renderSubject({ maxRpm: 20 })
			await typeRpm('25')

			await userEvent.click(execute())

			expect(mutationMethods()).toEqual([])
		})

		it('sends a value of exactly the limit', async () => {
			renderSubject({ maxRpm: 20 })
			await typeRpm('20')

			await userEvent.click(execute())

			expect(screen.queryByRole('alert')).not.toBeInTheDocument()
			expect(mutationCall('goFor').args).toEqual([20, 1])
		})

		it.each([{ maxRpm: undefined }, { maxRpm: 0 }])(
			'does not cap or flag with a maxRpm of $maxRpm',
			async ({ maxRpm }) => {
				renderSubject({ maxRpm })
				await typeRpm('500')

				await userEvent.click(execute())

				expect(rpmField()).not.toHaveAttribute('max')
				expect(screen.queryByRole('alert')).not.toBeInTheDocument()
				expect(mutationCall('goFor').args).toEqual([500, 1])
			}
		)
	})
})
