import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { commonApi } from '@viamrobotics/sdk'
import { executeButton, statusLine } from '#lib/components/__tests__/fixtures/locators.js'
import {
	type MutationCall,
	mutationCall,
	mutationCalls,
	queryRequest,
	stageRobotQuery,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../MoveForm.svelte'

const pose = { x: 1, y: 2, z: 3, oX: 0, oY: 0, oZ: 1, theta: 45 }

const STORAGE_KEY = 'test-part/test-motion/motion-move'

let user: ReturnType<typeof userEvent.setup>

const outcomes: Outcome[] = [
	{ name: 'returns true', statusText: 'Move succeeded', settle: (call) => call.resolve(true) },
	{
		name: 'returns false',
		statusText: 'Move returned false',
		settle: (call) => call.resolve(false),
	},
	{
		name: 'rejects',
		statusText: 'Move failed',
		settle: (call) => call.reject(new Error('no path')),
	},
]

interface Outcome {
	name: string
	statusText: string
	settle: (call: MutationCall) => Promise<void>
}

function renderSubject(props: { frameName?: string; destination?: string } = {}) {
	render(Subject, {
		props: {
			partID: 'test-part',
			resourceName: 'test-motion',
			frameName: 'my-arm',
			destination: 'world',
			...props,
		},
	})
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('Motion move form', () => {
	beforeEach(() => {
		localStorage.clear()
		user = userEvent.setup()
		stageRobotQuery('getPose', {
			data: new commonApi.PoseInFrame({ referenceFrame: 'base', pose: new commonApi.Pose(pose) }),
		})
	})

	it('sends the move to the motion service resource', async () => {
		renderSubject()

		await user.click(executeButton())

		expect(mutationCall('move').name).toBe('test-motion')
	})

	it('hands the move the destination, the frame, and no world state or constraints', async () => {
		renderSubject({ destination: 'base' })

		await user.click(executeButton())

		expect(mutationCall('move').args).toEqual([
			{ referenceFrame: 'base', pose },
			'my-arm',
			undefined,
			undefined,
		])
	})

	it('hands the move the parsed constraints', async () => {
		const constraints = '{"orientationConstraint": [{"orientationToleranceDegs": 5}]}'
		localStorage.setItem(`${STORAGE_KEY}/constraints`, JSON.stringify(constraints))
		renderSubject()

		await user.click(executeButton())

		expect(mutationCall('move').args[3]).toMatchObject({
			orientationConstraint: [{ orientationToleranceDegs: 5 }],
		})
	})

	it('reads the pose for the frame in the destination frame', () => {
		renderSubject({ destination: 'base' })

		expect(queryRequest('getPose').args).toEqual(['my-arm', 'base', []])
	})

	it('reads no pose while no frame is chosen', () => {
		renderSubject({ frameName: '' })

		expect(queryRequest('getPose').options).toEqual({ enabled: false })
	})

	it('pre-fills the pose editor from the pose it reads', () => {
		renderSubject()

		expect(screen.getByRole('spinbutton', { name: 'θ' })).toHaveValue(45)
	})

	it('says it is moving while the move is in flight', async () => {
		renderSubject()

		await user.click(executeButton())

		expect(statusLine()).toHaveTextContent('Moving')
	})

	it.each(outcomes)('says "$statusText" when move $name', async ({ statusText, settle }) => {
		renderSubject()
		await user.click(executeButton())

		await settle(mutationCall('move'))

		expect(statusLine()).toHaveTextContent(statusText)
	})

	it.each(outcomes)('reads the pose again when move $name', async ({ settle }) => {
		renderSubject()
		const fetchesBefore = queryRequest('getPose').fetches
		await user.click(executeButton())

		await settle(mutationCall('move'))

		expect(queryRequest('getPose').fetches).toBe(fetchesBefore + 1)
	})

	it('says Move failed and sends nothing when the world state does not parse', async () => {
		localStorage.setItem(`${STORAGE_KEY}/world-state`, JSON.stringify('{'))
		renderSubject()

		await user.click(executeButton())

		expect(statusLine()).toHaveTextContent('Move failed')
		expect(mutationCalls()).toHaveLength(0)
	})

	it('reports a parse failure in the section error indicator', async () => {
		localStorage.setItem(`${STORAGE_KEY}/world-state`, JSON.stringify('{'))
		renderSubject()

		await user.click(executeButton())

		expect(
			screen.getByRole('button', { name: 'Move: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})
})
