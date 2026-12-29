import { screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { mutationCall } from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../ReadAnalogReaderWidget.svelte'
import { pressGet } from './fixtures/get-button'

const MISSING_NAME_REASON = 'Enter an analog reader name.'

const ERROR_INDICATOR = 'ReadAnalogReader: 1 error, show details'

const analogReading = { value: 512, minRange: 0, maxRange: 1023, stepSize: 1 }

function renderSubject() {
	return renderInPane(Subject, { resourceName: 'test-board' })
}

function typeReader(reader: string) {
	return userEvent.type(screen.getByRole('textbox', { name: 'Analog reader' }), reader)
}

function readoutOf(name: string) {
	return screen.getByRole('group', { name })
}

async function submitRead(reader: string, reading: typeof analogReading) {
	await typeReader(reader)
	await pressGet()
	await mutationCall('readAnalogReader').resolve(reading)
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Board ReadAnalogReader widget', () => {
	it('reads - until a reading arrives', async () => {
		await renderSubject()

		expect(readoutOf('Value').textContent?.trim()).toBe('-')
	})

	it('holds Get back with the missing-name reason while the name is empty', async () => {
		await renderSubject()

		const get = screen.getByRole('button', { name: 'Get' })
		expect(get).toBeDisabled()
		expect(get).not.toHaveAttribute('disabled')
		expect(get).not.toHaveAttribute('aria-busy')
		expect(get).toHaveAccessibleDescription(MISSING_NAME_REASON)
	})

	it('sends the reader name to its board', async () => {
		await renderSubject()
		await typeReader('a1')

		await pressGet()

		expect(mutationCall('readAnalogReader')).toMatchObject({ args: ['a1'], name: 'test-board' })
	})

	it('trims the reader name before sending', async () => {
		await renderSubject()
		await typeReader('  a1  ')

		await pressGet()

		expect(mutationCall('readAnalogReader').args).toEqual(['a1'])
	})

	it('shows the value and step size', async () => {
		await renderSubject()

		await submitRead('a1', analogReading)

		expect(readoutOf('Value').textContent?.trim()).toBe('512')
		expect(readoutOf('Step size').textContent?.trim()).toBe('1')
		const [valueStatus, stepStatus] = screen.getAllByRole('status')
		expect(valueStatus, 'Value announced').toContainElement(readoutOf('Value'))
		expect(stepStatus, 'Step size announced').toContainElement(readoutOf('Step size'))
	})

	it('shows both ends of the range', async () => {
		await renderSubject()

		await submitRead('a1', analogReading)

		const range = within(screen.getByRole('group', { name: 'Range' }))
		expect(range.getByText('0')).toBeInTheDocument()
		expect(range.getByText('1023')).toBeInTheDocument()
	})

	it('clears the reading when the reader name changes', async () => {
		await renderSubject()
		await submitRead('a1', analogReading)

		await typeReader('2')

		expect(readoutOf('Value').textContent?.trim()).toBe('-')
		expect(screen.queryByRole('group', { name: 'Range' })).not.toBeInTheDocument()
	})

	it('draws no range when the reader has none', async () => {
		await renderSubject()

		await submitRead('a2', { value: 3, minRange: 0, maxRange: 0, stepSize: 1 })

		expect(readoutOf('Value').textContent?.trim()).toBe('3')
		expect(screen.queryByRole('group', { name: 'Range' })).not.toBeInTheDocument()
	})

	it('draws no range when the maximum is below the minimum', async () => {
		await renderSubject()

		await submitRead('a2', { value: 3, minRange: 10, maxRange: 5, stepSize: 1 })

		expect(readoutOf('Value').textContent?.trim()).toBe('3')
		expect(screen.queryByRole('group', { name: 'Range' })).not.toBeInTheDocument()
	})

	it('keeps the earlier reading when a read for the same reader fails', async () => {
		await renderSubject()
		await submitRead('a1', analogReading)

		await pressGet()
		await mutationCall('readAnalogReader').reject(new Error('no such reader'))

		expect(readoutOf('Value').textContent?.trim()).toBe('512')
	})

	it('does not show a reading for an old reader that lands after the name changed', async () => {
		await renderSubject()
		await typeReader('a1')
		await pressGet()
		await typeReader('2')

		await mutationCall('readAnalogReader').resolve(analogReading)

		expect(readoutOf('Value').textContent?.trim()).toBe('-')
	})

	it("shows the read error in the section's error indicator", async () => {
		await renderSubject()
		await typeReader('a1')
		await pressGet()

		await mutationCall('readAnalogReader').reject(new Error('no such reader'))

		expect(screen.getByRole('button', { name: ERROR_INDICATOR })).toBeInTheDocument()
	})
})

describe('Board ReadAnalogReader widget in a 320 px pane', () => {
	it('does not scroll horizontally with a wide range and a read error', async () => {
		const { pane, root } = await renderSubject()
		await submitRead('a1', {
			value: 4_294_967_295,
			minRange: 0,
			maxRange: 4_294_967_295,
			stepSize: 1,
		})

		await pressGet()
		await mutationCall('readAnalogReader').reject(new Error('no such reader'))
		await screen.findByRole('button', { name: ERROR_INDICATOR })

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
