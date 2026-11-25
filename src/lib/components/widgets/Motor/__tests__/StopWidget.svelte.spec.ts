import { fireEvent, render, screen } from '@testing-library/svelte'
import { MotorClient } from '@viamrobotics/sdk'
import { mutationCall } from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/__fixtures__/render-in-pane'
import Subject from '../StopWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

describe('Motor Stop widget', () => {
	it('hands the Stop component the motor client, and sends stop to the motor', async () => {
		render(Subject, { props: { partID: 'test-part', resourceName: 'test-motor' } })

		await fireEvent.click(screen.getByRole('button', { name: 'Stop' }))

		expect(mutationCall('stop')).toMatchObject({
			args: [],
			clientClass: MotorClient,
			name: 'test-motor',
			partID: 'test-part',
		})
	})
})

describe('Motor Stop widget in a 320 px pane', () => {
	it('fits the Stop button without scrolling', async () => {
		const { pane, root } = await renderInPane(Subject)

		expect(screen.getByRole('button', { name: 'Stop' })).toBeVisible()
		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
