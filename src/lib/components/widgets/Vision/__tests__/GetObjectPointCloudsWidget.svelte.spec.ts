import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { VisionClient } from '@viamrobotics/sdk'
import { isWholeOnRowOf } from '#lib/components/__tests__/fixtures/is-whole-on-row-of.js'
import { renderInPane } from '#lib/components/__tests__/fixtures/render-in-pane.js'
import {
	mutationCall,
	mutationCalls,
	type QueryData,
	resourceStatus,
	stageQuery,
	stageResourceStatuses,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { tick } from 'svelte'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../GetObjectPointCloudsWidget.svelte'
import {
	objectWithBoxAndSphere,
	objectWithMissingValues,
	objectWithNoPoints,
} from './fixtures/object-point-clouds.ts'

const props = { partID: 'test-part', resourceName: 'test-vision' }

function queryButton() {
	return screen.getByRole('button', { name: 'Get object point clouds' })
}

async function fetchObjects(objects: QueryData<VisionClient, 'getObjectPointClouds'>) {
	await userEvent.click(queryButton())
	await mutationCall('getObjectPointClouds').resolve(objects)
}

async function renderFetched(objects: Parameters<typeof fetchObjects>[0]) {
	const view = render(Subject, { props })
	await fetchObjects(objects)
	return view
}

// Every live feed of the service and camera reads the one query for its objects.
async function landLiveRound(
	round: Parameters<typeof stageQuery<VisionClient, 'getObjectPointClouds'>>[2] = {
		data: [objectWithBoxAndSphere, objectWithMissingValues],
	}
) {
	stageQuery(VisionClient, 'getObjectPointClouds', round)
	await tick()
}

function previewButtons() {
	return screen.queryAllByRole('button', { name: /^Preview Object/u })
}

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('<GetObjectPointCloudsWidget>', () => {
	beforeEach(() => {
		stageResourceStatuses([
			resourceStatus({ name: 'cam-1', subtype: 'camera' }),
			resourceStatus({ name: 'cam-2', subtype: 'camera' }),
		])
	})

	it('fetches nothing until Get object point clouds is pressed', async () => {
		render(Subject, { props })

		expect(mutationCalls(), 'before the press').toEqual([])

		await userEvent.click(queryButton())

		expect(mutationCalls()).toHaveLength(1)
	})

	it('reads Objects as - with the fetch hint before a fetch', () => {
		render(Subject, { props })

		expect(screen.getByRole('group', { name: 'Objects' })).toHaveTextContent('-')
		expect(
			screen.getByText('Press Get object point clouds to fetch. The query is large and slow.')
		).toBeInTheDocument()
	})

	it('reads Objects as - without the hint when a fetch returns none', async () => {
		await renderFetched([])

		expect(screen.getByRole('group', { name: 'Objects' })).toHaveTextContent('-')
		expect(screen.queryByText(/Press Get object point clouds/u)).not.toBeInTheDocument()
	})

	it('renders its own Camera row and sends the first camera by default', async () => {
		render(Subject, { props })

		await userEvent.click(queryButton())

		expect(screen.getByRole('combobox', { name: 'Camera' })).toBeInTheDocument()
		expect(mutationCall('getObjectPointClouds').args).toEqual(['cam-1'])
	})

	it('hides the Camera row and sends cameraName when a host sets it', async () => {
		render(Subject, { props: { ...props, cameraName: 'cam-2' } })

		await userEvent.click(queryButton())

		expect(screen.queryByRole('combobox', { name: 'Camera' })).not.toBeInTheDocument()
		expect(mutationCall('getObjectPointClouds').args).toEqual(['cam-2'])
	})

	it('sends the empty name for the default camera when a host sets it', async () => {
		render(Subject, { props: { ...props, cameraName: '' } })

		await userEvent.click(queryButton())

		expect(screen.queryByRole('combobox', { name: 'Camera' })).not.toBeInTheDocument()
		expect(mutationCall('getObjectPointClouds').args).toEqual([''])
	})

	it('lists each object with its point count and its geometry folders', async () => {
		await renderFetched([objectWithBoxAndSphere, objectWithMissingValues])

		const [first, second] = within(
			await screen.findByRole('list', { name: 'Objects' })
		).getAllByRole('listitem')

		if (!first || !second) throw new Error('expected two objects')
		expect(within(first).getByRole('group', { name: 'Object 1' }).textContent).toMatch(
			/4\s*points/u
		)

		expect(within(first).getByRole('button', { name: 'crate (box)' })).toBeInTheDocument()
		expect(within(first).getByRole('button', { name: 'ball (sphere)' })).toBeInTheDocument()
		expect(within(first).queryByRole('button', { name: 'bare (box)' })).not.toBeInTheDocument()
		expect(within(second).getByRole('group', { name: 'Object 2' }).textContent).toMatch(
			/3\s*points/u
		)

		expect(within(second).getByRole('button', { name: 'bare (box)' })).toBeInTheDocument()
	})

	it('keeps the fetched objects when a live feed reads the same camera', async () => {
		await renderFetched([objectWithNoPoints])
		await vi.waitFor(() => expect(previewButtons()).toHaveLength(1))

		await landLiveRound()

		expect(previewButtons()).toHaveLength(1)
	})

	it('replaces the objects on the next press', async () => {
		await renderFetched([objectWithNoPoints])
		await landLiveRound()

		await fetchObjects([objectWithBoxAndSphere, objectWithMissingValues])

		await vi.waitFor(() => expect(previewButtons()).toHaveLength(2))
	})

	it('stays ready to press while a live feed reads the same camera', async () => {
		await renderFetched([objectWithNoPoints])

		await landLiveRound({ data: [objectWithNoPoints], refetching: true })

		expect(queryButton()).not.toBeDisabled()
		expect(screen.getByTestId('status-line')).not.toHaveTextContent('Fetching.')
	})

	it.each([
		{ changed: 'camera', next: { cameraName: 'cam-2' } },
		{ changed: 'vision service', next: { resourceName: 'other-vision' } },
	])('drops the objects when the $changed changes', async ({ next }) => {
		const { rerender } = render(Subject, { props: { ...props, cameraName: 'cam-1' } })
		await fetchObjects([objectWithNoPoints])
		await vi.waitFor(() => expect(previewButtons()).toHaveLength(1))

		await rerender(next)

		expect(previewButtons()).toHaveLength(0)
	})

	it('draws no scene until an object is previewed', async () => {
		const { baseElement } = await renderFetched([objectWithBoxAndSphere, objectWithMissingValues])

		expect(await screen.findByRole('button', { name: 'Preview Object 1' })).toBeInTheDocument()
		expect(screen.getByRole('button', { name: 'Preview Object 2' })).toBeInTheDocument()
		expect(baseElement.querySelector('canvas')).toBeNull()
	})

	it('opens one object in a dialog scene from Preview', async () => {
		await renderFetched([objectWithBoxAndSphere, objectWithMissingValues])

		await userEvent.click(await screen.findByRole('button', { name: 'Preview Object 2' }))

		const dialog = await screen.findByRole('dialog', { name: 'Object 2' })
		await vi.waitFor(() => expect(dialog.querySelector('canvas')).not.toBeNull())
	})

	it('removes the scene when the preview is closed', async () => {
		const { baseElement } = await renderFetched([objectWithBoxAndSphere, objectWithMissingValues])
		await userEvent.click(await screen.findByRole('button', { name: 'Preview Object 2' }))
		const dialog = await screen.findByRole('dialog', { name: 'Object 2' })
		await vi.waitFor(() => expect(dialog.querySelector('canvas')).not.toBeNull())

		await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }))

		await vi.waitFor(() => expect(baseElement.querySelector('canvas')).toBeNull())
	})

	it('opens a preview scene for an object with no points', async () => {
		await renderFetched([objectWithNoPoints])

		await userEvent.click(await screen.findByRole('button', { name: 'Preview Object 1' }))

		const dialog = await screen.findByRole('dialog', { name: 'Object 1' })
		await vi.waitFor(() => expect(dialog.querySelector('canvas')).not.toBeNull())
		expect(screen.queryByRole('alert')).not.toBeInTheDocument()
	})

	it('holds Get object point clouds back while a fetch is in flight', async () => {
		await renderFetched([objectWithNoPoints])
		const button = queryButton()
		await userEvent.click(button)

		await userEvent.click(button)

		expect(button).toBeDisabled()
		expect(button).not.toHaveAttribute('disabled')
		expect(button).not.toHaveAttribute('aria-busy')
		expect(button).toHaveAccessibleDescription(
			'Wait for the object point clouds in flight to finish.'
		)

		expect(mutationCalls()).toHaveLength(2)
	})

	it('says it is getting object point clouds while a fetch is in flight', async () => {
		await renderFetched([objectWithNoPoints])
		await userEvent.click(queryButton())

		expect(screen.getByTestId('status-line')).toHaveTextContent('Fetching.')
	})

	it('shows no error when a live feed of the same camera fails', async () => {
		await renderFetched([objectWithNoPoints])

		await landLiveRound({ error: new Error('no camera') })

		expect(
			screen.getByRole('button', { name: 'GetObjectPointClouds: No errors' })
		).toBeInTheDocument()
	})

	it('shows the error of a failed fetch in the section error indicator', async () => {
		render(Subject, { props })
		await userEvent.click(queryButton())
		await mutationCall('getObjectPointClouds').reject(new Error('no camera'))

		expect(
			screen.getByRole('button', { name: 'GetObjectPointClouds: 1 error, show details' })
		).toBeInTheDocument()
	})

	it('says a failed fetch failed', async () => {
		render(Subject, { props })
		await userEvent.click(queryButton())

		await mutationCall('getObjectPointClouds').reject(new Error('no camera'))

		await vi.waitFor(() =>
			expect(screen.getByTestId('status-line')).toHaveTextContent('Fetch failed')
		)
	})

	it('shows a failure whole on the row of its button', async () => {
		await renderInPane(Subject)
		await userEvent.click(queryButton())
		await mutationCall('getObjectPointClouds').reject(new Error('no camera'))
		await expect
			.poll(() => screen.getByTestId('status-line').textContent.trim())
			.toBe('Fetch failed')

		expect(isWholeOnRowOf(screen.getByTestId('status-line'), queryButton())).toBe(true)
	})
})
