import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { MotionConfiguration, slamApi, SlamClient, SlamPosition } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/fixtures/InWidgetsProvider.svelte'
import {
	executeButton,
	statusLine,
	statusText,
} from '#lib/components/__tests__/fixtures/locators.js'
import {
	mutationCall,
	mutationCalls,
	queryRequest,
	stageQuery,
	stubClient,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../MoveOnMapControl.svelte'
import { endPositionField } from './fixtures/end-position-field.ts'

const props = { partID: 'test-part', resourceName: 'test-slam' }

let user: ReturnType<typeof userEvent.setup>

const pose = { x: 1000, y: 2000, z: 0, oX: 0, oY: 0, oZ: 1, theta: 90 }

function stageSlam(options: { cloudSlam?: boolean; hasPosition?: boolean } = {}) {
	const { cloudSlam = false, hasPosition = true } = options
	stageQuery(SlamClient, 'getProperties', {
		data: new slamApi.GetPropertiesResponse({ cloudSlam }),
	})

	stageQuery(SlamClient, 'getPosition', hasPosition ? { data: new SlamPosition({ pose }) } : {})
}

function renderSubject() {
	render(InWidgetsProvider, { props: { component: Subject, props } })
}

async function sentMove() {
	await expect.poll(() => mutationCalls().some((call) => call.method === 'moveOnMap')).toBe(true)
	return mutationCall('moveOnMap')
}

async function typeDestination(user: ReturnType<typeof userEvent.setup>) {
	await user.type(endPositionField('X'), '1')
	await user.type(endPositionField('Y'), '2')
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

beforeEach(() => {
	user = userEvent.setup()
	stageSlam()
})

describe('Slam MoveOnMap control', () => {
	it('moves to a typed destination in millimeters, keeping the base facing its current way', async () => {
		renderSubject()
		await typeDestination(user)

		await user.click(executeButton())

		const move = await sentMove()
		expect(move.args).toEqual([pose, expect.anything(), expect.anything()])
	})

	it('ends Stop at the right edge of every field in a wide widget', async () => {
		const { pane } = await renderInPane(Subject, { width: 700 })

		const right = (element: Element) => element.getBoundingClientRect().right
		const stopRight = right(screen.getByRole('button', { name: 'Stop' }))
		const fields = [...screen.getAllByRole('textbox'), ...screen.getAllByRole('spinbutton')]
		for (const field of fields) {
			expect(right(field.closest('.field-row') ?? field)).toBe(stopRight)
		}

		expect(fields).toHaveLength(5)
		expect(stopRight, 'the fields fill the widget').toBe(right(pane))
	})

	it('reads the position once, with no timer', () => {
		renderSubject()

		expect(queryRequest('getPosition').options).toEqual({ enabled: true, refetchInterval: false })
	})

	it('refetches the position on Execute and sends the orientation it reads then', async () => {
		renderSubject()
		await typeDestination(user)
		const freshPose = { x: 1000, y: 2000, z: 0, oX: 0.5, oY: 0.25, oZ: 0.75, theta: 45 }
		stageQuery(SlamClient, 'getPosition', { data: new SlamPosition({ pose: freshPose }) })
		const fetchesBefore = queryRequest('getPosition').fetches

		await user.click(executeButton())

		const move = await sentMove()
		expect(move.args).toEqual([freshPose, expect.anything(), expect.anything()])
		expect(queryRequest('getPosition').fetches).toBe(fetchesBefore + 1)
	})

	it('holds back Execute until the position loads', async () => {
		stageSlam({ hasPosition: false })
		renderSubject()
		await typeDestination(user)

		await user.click(executeButton())

		expect(executeButton()).toBeDisabled()
		expect(executeButton()).not.toHaveAttribute('disabled')
		expect(executeButton()).not.toHaveAttribute('aria-busy')
		expect(executeButton()).toHaveAccessibleDescription('Waiting for position')
		expect(mutationCalls()).toHaveLength(0)
	})

	it('does not wait for a position when the properties read fails', async () => {
		stageQuery(SlamClient, 'getProperties', { error: new Error('slam unreachable') })
		renderSubject()
		await typeDestination(user)

		expect(executeButton()).not.toBeDisabled()
	})

	it('moves under Cloud SLAM too, with the default orientation and no position read', async () => {
		stageSlam({ cloudSlam: true, hasPosition: false })
		renderSubject()
		await typeDestination(user)

		await user.click(executeButton())

		expect(queryRequest('getPosition').fetches).toBe(0)
		const move = await sentMove()
		expect(move.args).toEqual([
			{ x: 1000, y: 2000, z: 0, oX: 0, oY: 0, oZ: 1, theta: 0 },
			expect.anything(),
			expect.anything(),
		])
	})

	it('sends no move and says it failed when the position read fails', async () => {
		renderSubject()
		await typeDestination(user)
		stageQuery(SlamClient, 'getPosition', { error: new Error('slam unreachable') })

		await user.click(executeButton())

		await expect.poll(statusText).toBe('Move on map failed')
		expect(mutationCalls()).toHaveLength(0)
	})

	it("names the section's error indicator after the section", async () => {
		stageQuery(SlamClient, 'getPosition', { error: new Error('slam unreachable') })

		renderSubject()

		expect(
			await screen.findByRole('button', { name: 'Move on map: 1 error, show details' })
		).toBeInTheDocument()
	})

	it('passes the typed base name to the move call', async () => {
		renderSubject()
		await user.type(screen.getByRole('textbox', { name: 'Base name' }), 'my-base')
		await typeDestination(user)

		await user.click(executeButton())

		const move = await sentMove()
		expect(move.args).toEqual([
			expect.objectContaining({ x: 1000, y: 2000 }),
			'my-base',
			expect.anything(),
		])
	})

	it('sends the SLAM service name as the move component', async () => {
		stubClient(SlamClient, { name: 'test-slam' })
		renderSubject()
		await typeDestination(user)

		await user.click(executeButton())

		const move = await sentMove()
		expect(move.args[2]).toBe('test-slam')
	})

	it('sends the typed plan deviation as a MotionConfiguration', async () => {
		renderSubject()
		await typeDestination(user)
		await user.type(screen.getByRole('spinbutton', { name: 'Plan deviation' }), '0.5')

		await user.click(executeButton())

		const move = await sentMove()
		expect(move.args[3]).toEqual(new MotionConfiguration({ planDeviationM: 0.5 }))
	})

	it.each([
		{ typed: '', motionName: 'builtin' },
		{ typed: 'my-motion', motionName: 'my-motion' },
	])(
		'calls the $motionName motion service when "$typed" is typed',
		async ({ typed, motionName }) => {
			renderSubject()
			if (typed !== '') await user.type(screen.getByRole('textbox', { name: 'Motion name' }), typed)
			await typeDestination(user)

			await user.click(executeButton())

			const move = await sentMove()
			expect(move.name).toBe(motionName)
		}
	)

	it('says Moving on map while a move is in flight', async () => {
		renderSubject()
		await typeDestination(user)

		await user.click(executeButton())
		await sentMove()

		expect(statusText()).toBe('Moving on map.')
		expect(statusLine()).not.toHaveClass('text-danger-dark')
	})

	it('drops a second Execute press while MoveOnMap is pending', async () => {
		renderSubject()
		await typeDestination(user)
		await user.click(executeButton())
		await sentMove()

		await user.click(executeButton())

		expect(mutationCalls().filter((call) => call.method === 'moveOnMap')).toHaveLength(1)
		expect(executeButton()).toBeDisabled()
	})

	it('lets Execute run again once MoveOnMap settles', async () => {
		renderSubject()
		await typeDestination(user)
		await user.click(executeButton())
		const move = await sentMove()
		await move.resolve()
		await expect.poll(statusText).toBe('')

		await user.click(executeButton())

		await expect
			.poll(() => mutationCalls().filter((call) => call.method === 'moveOnMap'))
			.toHaveLength(2)
	})

	it('sends Stop for the typed base while MoveOnMap is pending', async () => {
		renderSubject()
		await user.type(screen.getByRole('textbox', { name: 'Base name' }), 'my-base')
		await typeDestination(user)
		await user.click(executeButton())
		await sentMove()

		await user.click(screen.getByRole('button', { name: 'Stop' }))

		expect(mutationCall('stopPlan').args).toEqual(['my-base'])
	})

	it('says the move failed when MoveOnMap rejects', async () => {
		renderSubject()
		await typeDestination(user)
		await user.click(executeButton())

		const move = await sentMove()
		await move.reject(new Error('no plan'))

		await expect.poll(statusText).toBe('Move on map failed')
		expect(statusLine()).toHaveClass('text-danger-dark')
	})

	it('clears the failed status on the next Execute press', async () => {
		renderSubject()
		await typeDestination(user)
		await user.click(executeButton())
		const move = await sentMove()
		await move.reject(new Error('no plan'))
		await expect.poll(statusText).toBe('Move on map failed')

		await user.click(executeButton())

		await expect.poll(statusText).toBe('Moving on map.')
	})

	it('clears the failed status when Stop is pressed', async () => {
		renderSubject()
		await typeDestination(user)
		await user.click(executeButton())
		const move = await sentMove()
		await move.reject(new Error('no plan'))
		await expect.poll(statusText).toBe('Move on map failed')

		await user.click(screen.getByRole('button', { name: 'Stop' }))

		await expect.poll(statusText).toBe('')
		expect(statusLine()).not.toHaveClass('text-danger-dark')
	})

	it('says Stop failed when StopPlan rejects', async () => {
		renderSubject()
		await user.click(screen.getByRole('button', { name: 'Stop' }))

		await mutationCall('stopPlan').reject(new Error('no plan'))

		await expect.poll(statusText).toBe('Stop failed')
		expect(statusLine()).toHaveClass('text-danger-dark')
	})
})
