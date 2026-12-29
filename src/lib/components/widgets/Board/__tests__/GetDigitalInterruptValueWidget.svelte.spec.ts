import { screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { mutationCall } from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../GetDigitalInterruptValueWidget.svelte'
import { pressGet } from './fixtures/get-button'

const MISSING_NAME_REASON = 'Enter a digital interrupt name.'

const ERROR_INDICATOR = 'GetDigitalInterruptValue: 1 error, show details'

function renderSubject() {
	return renderInPane(Subject, { resourceName: 'test-board' })
}

function typeName(name: string) {
	return userEvent.type(screen.getByRole('textbox', { name: 'Digital interrupt' }), name)
}

function valueReadout() {
	return screen.getByRole('group', { name: 'Value' })
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Board GetDigitalInterruptValue widget', () => {
	it('reads - until a value arrives', async () => {
		await renderSubject()

		expect(valueReadout().textContent?.trim()).toBe('-')
	})

	it('holds Get back with the missing-name reason while the name is empty', async () => {
		await renderSubject()

		const get = screen.getByRole('button', { name: 'Get' })
		expect(get).toBeDisabled()
		expect(get).not.toHaveAttribute('disabled')
		expect(get).not.toHaveAttribute('aria-busy')
		expect(get).toHaveAccessibleDescription(MISSING_NAME_REASON)
	})

	it('sends the interrupt name and shows the count', async () => {
		await renderSubject()
		await typeName('d1')

		await pressGet()
		await mutationCall('getDigitalInterruptValue').resolve(1284)

		expect(mutationCall('getDigitalInterruptValue')).toMatchObject({
			args: ['d1'],
			name: 'test-board',
		})

		expect(valueReadout().textContent?.trim()).toBe('1284')
		expect(screen.getByRole('status'), 'announced').toContainElement(valueReadout())
	})

	it('trims the name before sending', async () => {
		await renderSubject()
		await typeName('  d1  ')

		await pressGet()

		expect(mutationCall('getDigitalInterruptValue').args).toEqual(['d1'])
	})

	it('clears the count when the interrupt name changes', async () => {
		await renderSubject()
		await typeName('d1')
		await pressGet()
		await mutationCall('getDigitalInterruptValue').resolve(1284)

		await typeName('2')

		expect(valueReadout().textContent?.trim()).toBe('-')
	})

	it('leaves no count when a read for a changed name fails', async () => {
		await renderSubject()
		await typeName('d1')
		await pressGet()
		await mutationCall('getDigitalInterruptValue').resolve(1284)
		await typeName('2')

		await pressGet()
		await mutationCall('getDigitalInterruptValue').reject(new Error('no such interrupt'))

		expect(valueReadout().textContent?.trim()).toBe('-')
	})

	it('does not show a count for an old name that resolves after the name changed', async () => {
		await renderSubject()
		await typeName('d1')
		await pressGet()
		await typeName('2')

		await mutationCall('getDigitalInterruptValue').resolve(1284)

		expect(valueReadout().textContent?.trim()).toBe('-')
	})

	it("shows the read error in the section's error indicator", async () => {
		await renderSubject()
		await typeName('d1')
		await pressGet()

		await mutationCall('getDigitalInterruptValue').reject(new Error('no such interrupt'))

		expect(screen.getByRole('button', { name: ERROR_INDICATOR })).toBeInTheDocument()
	})
})

describe('Board GetDigitalInterruptValue widget in a 320 px pane', () => {
	it('does not scroll horizontally with a large count and a read error', async () => {
		const { pane, root } = await renderSubject()
		await typeName('d1')
		await pressGet()
		await mutationCall('getDigitalInterruptValue').resolve(4_294_967_295)
		await pressGet()
		await mutationCall('getDigitalInterruptValue').reject(new Error('no such interrupt'))
		await screen.findByRole('button', { name: ERROR_INDICATOR })

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
