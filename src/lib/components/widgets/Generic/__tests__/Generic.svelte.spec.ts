import { screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { mutationCall } from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Generic from '../Generic.svelte'

function renderGeneric(isComponent: boolean) {
	return renderInPane<{ isComponent: boolean }>(Generic, {
		resourceName: 'my-generic',
		props: { isComponent },
	})
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Generic widget', () => {
	it.each([
		[
			'a generic component',
			true,
			'https://docs.viam.com/reference/apis/components/generic/#docommand',
		],
		[
			'a generic service',
			false,
			'https://docs.viam.com/reference/apis/services/generic/#docommand',
		],
	])('links its DoCommand heading to the docs of %s', async (_label, isComponent, href) => {
		await renderGeneric(isComponent)

		expect(screen.getByRole('link', { name: 'DoCommand docs' })).toHaveAttribute('href', href)
	})

	it.each([
		['a generic component', true],
		['a generic service', false],
	])('draws the DoCommand editors for %s', async (_label, isComponent) => {
		await renderGeneric(isComponent)

		expect(await screen.findByRole('textbox', { name: 'Input' })).toBeInTheDocument()
		expect(screen.getByRole('button', { name: 'Execute' })).toBeInTheDocument()
	})

	it('sends the command to the resource it was given', async () => {
		await renderGeneric(true)

		await userEvent.click(screen.getByRole('button', { name: 'Execute' }))

		expect(mutationCall('doCommand').name).toBe('my-generic')
	})

	it('shows an error once, in its own heading row', async () => {
		await renderGeneric(true)
		await userEvent.click(screen.getByRole('button', { name: 'Execute' }))

		await mutationCall('doCommand').reject(new Error('command refused'))

		const indicators = await screen.findAllByRole('button', { name: /1 error/u })
		expect(indicators).toHaveLength(1)
		const heading = screen.getByRole('heading', { name: 'DoCommand' })
		expect(heading.parentElement).toContainElement(indicators[0] ?? null)
	})
})
