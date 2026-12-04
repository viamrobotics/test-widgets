import { screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { mutationCall } from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Subject from '../ReadAnalogReaderWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const MISSING_NAME_REASON = 'Enter an analog reader name.'
const ERROR_INDICATOR = 'ReadAnalogReader: 1 error, copy to clipboard'
const READING = { value: 512, minRange: 0, maxRange: 1023, stepSize: 1 }

const renderSubject = () => renderInPane(Subject, { resourceName: 'test-board' })

const typeReader = (reader: string) =>
	userEvent.type(screen.getByRole('textbox', { name: 'Analog reader' }), reader)

const pressGet = () => userEvent.click(screen.getByRole('button', { name: 'Get' }))

const readoutOf = (name: string) => within(screen.getByRole('group', { name })).getByRole('status')

const getReading = async (reader: string, reading: typeof READING) => {
	await typeReader(reader)
	await pressGet()
	await mutationCall('readAnalogReader').resolve(reading)
}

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

		await getReading('a1', READING)

		expect(readoutOf('Value').textContent?.trim()).toBe('512')
		expect(readoutOf('Step size').textContent?.trim()).toBe('1')
	})

	it('shows both ends of the range', async () => {
		await renderSubject()

		await getReading('a1', READING)

		const range = within(screen.getByRole('group', { name: 'Range' }))
		expect(range.getByText('0')).toBeInTheDocument()
		expect(range.getByText('1023')).toBeInTheDocument()
	})

	it('clears the reading when the reader name changes', async () => {
		await renderSubject()
		await getReading('a1', READING)

		await typeReader('2')

		expect(readoutOf('Value').textContent?.trim()).toBe('-')
		expect(screen.queryByRole('group', { name: 'Range' })).not.toBeInTheDocument()
	})

	it('draws no range when the reader has none', async () => {
		await renderSubject()

		await getReading('a2', { value: 3, minRange: 0, maxRange: 0, stepSize: 1 })

		expect(readoutOf('Value').textContent?.trim()).toBe('3')
		expect(screen.queryByRole('group', { name: 'Range' })).not.toBeInTheDocument()
	})

	it('draws no range when the maximum is below the minimum', async () => {
		await renderSubject()

		await getReading('a2', { value: 3, minRange: 10, maxRange: 5, stepSize: 1 })

		expect(readoutOf('Value').textContent?.trim()).toBe('3')
		expect(screen.queryByRole('group', { name: 'Range' })).not.toBeInTheDocument()
	})

	it('keeps the earlier reading when a read for the same reader fails', async () => {
		await renderSubject()
		await getReading('a1', READING)

		await pressGet()
		await mutationCall('readAnalogReader').reject(new Error('no such reader'))

		expect(readoutOf('Value').textContent?.trim()).toBe('512')
	})

	it('does not show a reading for an old reader that lands after the name changed', async () => {
		await renderSubject()
		await typeReader('a1')
		await pressGet()
		await typeReader('2')

		await mutationCall('readAnalogReader').resolve(READING)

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
		await getReading('a1', {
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
