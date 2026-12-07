import { screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { executeButton } from '#lib/components/__tests__/fixtures/locators.js'
import {
	mutationCall,
	mutationCalls,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../WriteAnalogWidget.svelte'
import { pressExecute } from './fixtures/press-execute'

const PIN_HINT = 'Enter a pin in the Pin field above.'

const OWN_PIN_REASON = 'Enter a pin.'

const VALUE_HINT = 'Enter a whole number to execute.'

const BUSY_REASON = 'Wait for the call in flight on this pin to finish.'

const ERROR_INDICATOR = 'WriteAnalog: 1 error, copy to clipboard'

function renderSubject(pin?: string) {
	return renderInPane(Subject, {
		resourceName: 'test-board',
		...(pin === undefined ? {} : { props: { pin } }),
	})
}

function typePin(pin: string) {
	return userEvent.type(screen.getByRole('textbox', { name: 'Pin' }), pin)
}

function valueField() {
	return screen.getByRole('spinbutton', { name: 'Value' })
}

async function replaceValue(typed: string) {
	await userEvent.clear(valueField())
	if (typed !== '') await userEvent.type(valueField(), typed)
}

function expectHeldBack(reason: string) {
	const button = executeButton()
	expect(button).toBeDisabled()
	expect(button).not.toHaveAttribute('disabled')
	expect(button).not.toHaveAttribute('aria-busy')
	expect(button).toHaveAccessibleDescription(reason)
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Board WriteAnalog widget', () => {
	it('draws its own Pin field and sends that pin with the value', async () => {
		await renderSubject()
		await typePin('a1')
		await replaceValue('512')

		await pressExecute()

		expect(mutationCall('writeAnalog')).toMatchObject({ args: ['a1', 512], name: 'test-board' })
	})

	it('trims the pin before sending', async () => {
		await renderSubject()
		await typePin('  a1  ')

		await pressExecute()

		expect(mutationCall('writeAnalog').args).toEqual(['a1', 0])
	})

	it.each([
		{ title: 'a fractional value', typed: '1.5' },
		{ title: 'an empty value', typed: '' },
	])('holds Execute back and marks the field invalid for $title', async ({ typed }) => {
		await renderSubject()
		await typePin('a1')

		await replaceValue(typed)

		expectHeldBack(VALUE_HINT)
		expect(valueField()).toHaveAttribute('aria-invalid', 'true')
		expect(valueField()).toHaveAccessibleDescription(VALUE_HINT)
	})

	it.each([
		{ title: 'empty', typed: '' },
		{ title: 'only a space', typed: ' ' },
	])('holds Execute back with the pin reason while the Pin field is $title', async ({ typed }) => {
		await renderSubject()

		if (typed !== '') await typePin(typed)

		expectHeldBack(OWN_PIN_REASON)
	})

	it('draws no Pin field, shows no pin hint, and sends the passed pin', async () => {
		await renderSubject('7')

		expect(screen.queryByRole('textbox', { name: 'Pin' })).not.toBeInTheDocument()
		expect(screen.queryByText(PIN_HINT)).not.toBeInTheDocument()
		await pressExecute()

		expect(mutationCall('writeAnalog').args).toEqual(['7', 0])
	})

	it('holds Execute back with the hint for an empty passed pin', async () => {
		await renderSubject('')

		expect(screen.getByText(PIN_HINT)).toBeInTheDocument()
		expectHeldBack(PIN_HINT)
	})

	it('holds Execute back while a write is in flight and drops a second press', async () => {
		await renderSubject()
		await typePin('a1')
		await pressExecute()

		await pressExecute()

		expectHeldBack(BUSY_REASON)
		expect(mutationCalls()).toHaveLength(1)
	})

	it('releases Execute once the write settles', async () => {
		await renderSubject()
		await typePin('a1')
		await pressExecute()

		await mutationCall('writeAnalog').resolve()

		expect(executeButton()).not.toHaveAccessibleDescription(BUSY_REASON)
	})

	it("shows a failed write in the section's error indicator", async () => {
		await renderSubject()
		await typePin('a1')
		await pressExecute()

		await mutationCall('writeAnalog').reject(new Error('analog write failed'))

		expect(screen.getByRole('button', { name: ERROR_INDICATOR })).toBeInTheDocument()
	})
})

describe('Board WriteAnalog widget in a 320 px pane', () => {
	it('does not scroll horizontally with the value hint and a write error', async () => {
		const { pane, root } = await renderSubject()
		await typePin('a-pin-with-a-long-name')
		await pressExecute()
		await mutationCall('writeAnalog').reject(new Error('analog write failed'))
		await replaceValue('1.5')
		await screen.findByText(VALUE_HINT)
		await screen.findByRole('button', { name: ERROR_INDICATOR })

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
