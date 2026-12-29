import { fireEvent, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { mutationCall } from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import type { BoardPinWidgetExtraProps } from '../board-pin-widget-extra-props'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import { missingPinReason } from '../pin-held-back-reason'
import Subject from '../PwmFrequencyWidget.svelte'
import { queryButton } from './fixtures/get-button'

function renderSubject(pin?: string) {
	return renderInPane<BoardPinWidgetExtraProps>(Subject, {
		props: pin === undefined ? {} : { pin },
	})
}

function frequency() {
	return screen.getByRole('group', { name: 'Frequency' })
}

async function readPin(pin: string, reading: number) {
	await userEvent.type(screen.getByRole('textbox', { name: 'Pin' }), pin)
	await userEvent.click(queryButton())
	await mutationCall('getPWMFrequency').resolve(reading)
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Board PWMFrequency widget', () => {
	it.each(['', ' '])('holds Get back with the reason while the pin is %j', async (typed) => {
		await renderSubject()

		await fireEvent.input(screen.getByRole('textbox', { name: 'Pin' }), {
			target: { value: typed },
		})

		expect(queryButton()).toBeDisabled()
		expect(queryButton()).not.toHaveAttribute('disabled')
		expect(queryButton()).not.toHaveAttribute('aria-busy')
		expect(queryButton()).toHaveAccessibleDescription(missingPinReason(true))
		await userEvent.type(screen.getByRole('textbox', { name: 'Pin' }), '11')
		expect(queryButton()).not.toBeDisabled()
	})

	it('announces - with no unit before any Get', async () => {
		await renderSubject()

		expect(frequency().textContent?.trim()).toBe('-')
		expect(screen.getByRole('status'), 'announced').toContainElement(frequency())
	})

	it('sends the typed pin and shows the value with its unit', async () => {
		await renderSubject()

		await readPin('11', 1500)

		expect(mutationCall('getPWMFrequency').args).toEqual(['11'])
		await expect.poll(() => frequency().textContent).toContain('1500 Hz')
	})

	it('shows a fractional hertz reading as whole hertz', async () => {
		await renderSubject()

		await readPin('11', 1500.6)

		await expect.poll(() => frequency().textContent).toContain('1501 Hz')
	})

	it('sends the trimmed pin', async () => {
		await renderSubject()

		await userEvent.type(screen.getByRole('textbox', { name: 'Pin' }), ' 11 ')
		await userEvent.click(queryButton())

		expect(mutationCall('getPWMFrequency').args).toEqual(['11'])
	})

	it('clears the reading when the pin changes', async () => {
		await renderSubject()

		await readPin('11', 1500)
		await expect.poll(() => frequency().textContent).toContain('1500 Hz')
		await userEvent.type(screen.getByRole('textbox', { name: 'Pin' }), '2')

		expect(frequency().textContent?.trim()).toBe('-')
	})

	it('draws no Pin field, sends the passed pin and shows no hint', async () => {
		await renderSubject('7')

		expect(screen.queryByRole('textbox', { name: 'Pin' })).not.toBeInTheDocument()
		expect(screen.queryByText(missingPinReason(false))).not.toBeInTheDocument()
		await userEvent.click(queryButton())

		expect(mutationCall('getPWMFrequency').args).toEqual(['7'])
	})

	it('holds Get back with the hint for an empty passed pin', async () => {
		await renderSubject('')

		expect(queryButton()).toBeDisabled()
		expect(queryButton()).not.toHaveAttribute('disabled')
		expect(queryButton()).not.toHaveAttribute('aria-busy')
		expect(queryButton()).toHaveAccessibleDescription(missingPinReason(false))
	})

	it('leaves the dash when a read fails', async () => {
		await renderSubject()

		await userEvent.type(screen.getByRole('textbox', { name: 'Pin' }), '11')
		await userEvent.click(queryButton())
		await mutationCall('getPWMFrequency').reject(new Error('board refused'))
		await screen.findByRole('button', { name: 'PWMFrequency: 1 error, show details' })

		expect(frequency().textContent?.trim()).toBe('-')
	})

	it("shows the mutation error in the section's error indicator", async () => {
		await renderSubject()

		await userEvent.type(screen.getByRole('textbox', { name: 'Pin' }), '11')
		await userEvent.click(queryButton())
		await mutationCall('getPWMFrequency').reject(new Error('board refused'))
		await fireEvent.click(
			await screen.findByRole('button', { name: 'PWMFrequency: 1 error, show details' })
		)

		expect(screen.getByText(/board refused/iu)).toBeInTheDocument()
	})
})

describe('Board PWMFrequency widget in a 320 px pane', () => {
	it('does not scroll horizontally with a reading shown', async () => {
		const { pane, root } = await renderSubject()
		await readPin('11', 1500)
		await expect.poll(() => frequency().textContent).toContain('1500 Hz')

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
