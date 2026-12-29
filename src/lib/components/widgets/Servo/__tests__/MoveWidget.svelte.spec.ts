import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { ServoClient } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import { executeButton } from '#lib/components/__tests__/fixtures/locators.js'
import {
	mutationCall,
	mutationCalls,
	stageQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../MoveWidget.svelte'
import QuickMoveWidget from '../QuickMoveWidget.svelte'
import { angleField } from './fixtures/servo-fields'

const servoProps = { partID: 'test-part', resourceName: 'test-servo' }

function renderSubject(props: { minDegrees?: number; maxDegrees?: number } = {}) {
	render(InWidgetsProvider, {
		props: {
			component: Subject,
			props: { ...servoProps, ...props },
		},
	})
}

async function typeAngle(angle: string) {
	await userEvent.clear(angleField())
	await userEvent.type(angleField(), `${angle}{Tab}`)
}

async function executeAt(angle: string) {
	await typeAngle(angle)
	await userEvent.click(executeButton())
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Servo Move widget', () => {
	beforeEach(() => {
		stageQuery(ServoClient, 'getPosition', { data: 45 })
	})

	it('sends a Move to the typed angle when Execute is pressed', async () => {
		renderSubject()

		await executeAt('90')

		expect(mutationCall('move')).toMatchObject({ args: [90], name: 'test-servo' })
	})

	it('sends 180° for a typed angle above it when the host gives no maximum', async () => {
		renderSubject()

		await executeAt('200')

		expect(mutationCall('move').args).toEqual([180])
	})

	it('sends a Move typed before getPosition has returned', async () => {
		stageQuery(ServoClient, 'getPosition', { error: new Error('servo position unavailable') })
		renderSubject()

		await userEvent.type(angleField(), '90{Tab}')
		await userEvent.click(executeButton())

		expect(mutationCall('move').args).toEqual([90])
	})

	it('sends a move above 180° up to the maximum the host gives', async () => {
		renderSubject({ maxDegrees: 270 })

		await executeAt('200')

		expect(mutationCall('move').args).toEqual([200])
	})

	it('sends a move below the minimum the host gives at that minimum', async () => {
		renderSubject({ minDegrees: 20 })

		await executeAt('10')

		expect(mutationCall('move').args).toEqual([20])
	})

	it('holds Execute back until the Move settles', async () => {
		renderSubject()
		await userEvent.click(executeButton())
		await expect
			.poll(() => executeButton().getAttribute('aria-disabled'), { message: 'busy Execute' })
			.toBe('true')

		await mutationCall('move').resolve()

		await expect
			.poll(() => executeButton().getAttribute('aria-disabled'), { message: 'idle Execute' })
			.toBeNull()
	})

	it('draws progress dots on Execute only while its Move is in flight', async () => {
		renderSubject()
		await userEvent.click(executeButton())
		await expect.poll(() => executeButton().querySelector('.progress-dots')).not.toBeNull()

		await mutationCall('move').resolve()

		await expect.poll(() => executeButton().querySelector('.progress-dots')).toBeNull()
	})

	it("starts the next QuickMove step from the read position after Move's Execute fails", async () => {
		render(InWidgetsProvider, {
			props: { component: [Subject, QuickMoveWidget], props: servoProps },
		})
		await executeAt('90')
		await mutationCall('move').resolve()
		await expect
			.poll(() => executeButton().getAttribute('aria-disabled'), { message: 'idle Execute' })
			.toBeNull()

		await userEvent.clear(angleField())
		await userEvent.type(angleField(), '70{Tab}')
		await userEvent.click(executeButton())
		await mutationCall('move').reject(new Error('servo refused to move'))
		await expect
			.poll(() => executeButton().getAttribute('aria-disabled'), { message: 'idle after fail' })
			.toBeNull()

		await userEvent.click(screen.getByRole('button', { name: /^\+5°,/u }))

		await expect
			.poll(() => mutationCalls().map((call) => call.args), {
				message: 'the QuickMove step, sent once its debounce ends',
			})
			.toEqual([[90], [70], [50]])
	})

	it("shows the move error in the section's error indicator", async () => {
		renderSubject()
		await userEvent.click(executeButton())

		await mutationCall('move').reject(new Error('servo refused to move'))
		await fireEvent.click(screen.getByRole('button', { name: 'Move: 1 error, show details' }))

		expect(screen.getByText(/servo refused to move/iu)).toBeInTheDocument()
	})
})

describe('Servo Move widget in a pane', () => {
	it('does not scroll horizontally while the longest message shows', async () => {
		stageQuery(ServoClient, 'getPosition', { data: 359 })
		const { pane, root } = await renderInPane(Subject, { resourceName: 'test-servo' })
		await userEvent.clear(angleField())
		// No Tab: it focuses the reset button, whose own tooltip closes the message.
		await userEvent.type(angleField(), '90.5')
		expect(await screen.findByRole('tooltip'), 'the message open in this state').toHaveTextContent(
			'Desired angle must be a whole number of degrees'
		)

		expect(root.scrollWidth, 'widget root').toBeLessThanOrEqual(root.clientWidth)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
