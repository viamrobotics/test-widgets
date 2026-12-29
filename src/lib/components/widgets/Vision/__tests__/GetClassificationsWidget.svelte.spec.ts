import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { Classification } from '@viamrobotics/sdk'
import { isWholeOnRowOf } from '#lib/components/__tests__/fixtures/is-whole-on-row-of.js'
import { executeButton } from '#lib/components/__tests__/fixtures/locators.js'
import { renderInPane } from '#lib/components/__tests__/fixtures/render-in-pane.js'
import {
	mutationCall,
	mutationCalls,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import Subject from '../GetClassificationsWidget.svelte'
import {
	chooseFile,
	createImageFile,
	IMAGE_HEIGHT,
	IMAGE_WIDTH,
} from './fixtures/choose-image-file'
import { typeCount } from './fixtures/type-count.ts'

const props = { partID: 'test-part', resourceName: 'test-vision' }

async function chooseImage(container: HTMLElement) {
	const file = await createImageFile('cat.png')
	await chooseFile(container, file)
	await waitFor(() => expect(executeButton()).toBeEnabled())
	return file
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('GetClassifications widget', () => {
	it("sends the file's bytes, natural size, mime type, and a Count of 3 to start", async () => {
		const { container } = render(Subject, { props })
		const file = await chooseImage(container)

		await userEvent.click(executeButton())

		expect(mutationCalls()).toHaveLength(1)
		expect(mutationCall('getClassifications').args).toEqual([
			new Uint8Array(await file.arrayBuffer()),
			IMAGE_WIDTH,
			IMAGE_HEIGHT,
			'image/png',
			3,
		])
	})

	it('starts with a Count of 3', () => {
		render(Subject, { props })

		expect(screen.getByRole('spinbutton', { name: 'Count' })).toHaveValue(3)
	})

	it('sends the Count as n', async () => {
		const { container } = render(Subject, { props })
		await chooseImage(container)

		await typeCount('7')
		await userEvent.click(executeButton())

		expect(mutationCall('getClassifications').args.at(-1)).toBe(7)
	})

	it.each([
		{ label: 'cleared', text: '' },
		{ label: 'not a whole number', text: '2.5' },
		{ label: 'zero', text: '0' },
	])('holds Execute back while the Count is $label', async ({ text }) => {
		const { container } = render(Subject, { props })
		await chooseImage(container)

		await typeCount(text)

		expect(executeButton()).toBeDisabled()
		expect(executeButton()).toHaveAccessibleDescription('Enter a whole count of at least 1.')
		expect(screen.getByRole('spinbutton', { name: 'Count' })).toHaveAccessibleDescription(
			'Enter a whole count of at least 1.'
		)
	})

	it('holds Execute back while the classifications are in flight, and drops a press', async () => {
		const { container } = render(Subject, { props })
		await chooseImage(container)
		await userEvent.click(executeButton())

		await userEvent.click(executeButton())

		expect(executeButton()).toBeDisabled()
		expect(executeButton()).not.toHaveAttribute('disabled')
		expect(executeButton()).not.toHaveAttribute('aria-busy')
		expect(executeButton()).toHaveAccessibleDescription(
			'Wait for the classifications in flight to finish.'
		)

		expect(mutationCalls()).toHaveLength(1)
	})

	it('draws the chosen image once the response arrives', async () => {
		const { container } = render(Subject, { props })
		await chooseImage(container)
		await userEvent.click(executeButton())

		await mutationCall('getClassifications').resolve([
			new Classification({ className: 'tabby cat', confidence: 0.912 }),
		])

		expect(screen.getByRole('img', { name: 'Chosen image cat.png' })).toBeInTheDocument()
	})

	it('draws a row for each classification in the response', async () => {
		const { container } = render(Subject, { props })
		await chooseImage(container)
		await userEvent.click(executeButton())

		await mutationCall('getClassifications').resolve([
			new Classification({ className: 'tabby cat', confidence: 0.912 }),
		])

		expect(
			within(screen.getByRole('list', { name: 'Classifications' })).getByRole('listitem')
		).toHaveTextContent('tabby cat 91.20 %')
	})

	it('says Getting classifications while a fetch is pending', async () => {
		const { container } = render(Subject, { props })
		await chooseImage(container)

		await userEvent.click(executeButton())

		expect(screen.getByTestId('status-line')).toHaveTextContent('Getting classifications.')
		expect(screen.getByTestId('status-line')).not.toHaveClass('text-danger-dark')
	})

	it('says a failed fetch failed', async () => {
		const { container } = render(Subject, { props })
		await chooseImage(container)
		await userEvent.click(executeButton())

		await mutationCall('getClassifications').reject(new Error('model failed to load'))

		expect(screen.getByTestId('status-line')).toHaveTextContent('Get classifications failed')
		expect(screen.getByTestId('status-line')).toHaveClass('text-danger-dark')
	})

	it('reads - before Execute', () => {
		render(Subject, { props })

		expect(screen.getByRole('group', { name: 'Classifications' })).toHaveTextContent('-')
	})

	it("shows the GetClassifications error in the section's error indicator", async () => {
		const { container } = render(Subject, { props })
		await chooseImage(container)
		await userEvent.click(executeButton())
		await mutationCall('getClassifications').reject(new Error('model failed to load'))

		await fireEvent.click(
			screen.getByRole('button', { name: 'GetClassifications: 1 error, show details' })
		)

		expect(screen.getByText(/model failed to load/iu)).toBeInTheDocument()
	})

	it('shows a failure whole on the row of its button', async () => {
		const { container } = await renderInPane(Subject)
		await chooseImage(container)
		await userEvent.click(executeButton())
		await mutationCall('getClassifications').reject(new Error('no model'))
		await expect
			.poll(() => screen.getByTestId('status-line').textContent.trim())
			.toBe('Get classifications failed')

		expect(isWholeOnRowOf(screen.getByTestId('status-line'), executeButton())).toBe(true)
	})
})
