import { fireEvent, render, screen } from '@testing-library/svelte'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import { mutationCall } from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../StopWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Gripper Stop widget', () => {
	it('sends stop with no arguments to its gripper when Stop is pressed', async () => {
		render(InWidgetsProvider, {
			props: { component: Subject, props: { partID: 'test-part', resourceName: 'test-gripper' } },
		})

		await fireEvent.click(screen.getByRole('button', { name: 'Stop' }))

		expect(mutationCall('stop')).toMatchObject({
			args: [],
			name: 'test-gripper',
			partID: 'test-part',
		})
	})
})

describe('Gripper Stop widget in a 320 px pane', () => {
	it('does not scroll horizontally', async () => {
		const { pane, root } = await renderInPane(Subject)

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
