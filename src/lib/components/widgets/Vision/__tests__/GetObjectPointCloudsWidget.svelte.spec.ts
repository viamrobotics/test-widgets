import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { VisionClient } from '@viamrobotics/sdk'
import {
	holdRefetches,
	type QueryData,
	queryRequest,
	refetchCall,
	resourceStatus,
	stageQuery,
	stageResourceStatuses,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Subject from '../GetObjectPointCloudsWidget.svelte'
import {
	objectWithBoxAndSphere,
	objectWithMissingValues,
	objectWithNoPoints,
} from './__fixtures__/object-point-clouds.ts'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const PROPS = { partID: 'test-part', resourceName: 'test-vision' }

const objectsQuery = () => queryRequest('getObjectPointClouds')

const getButton = () => screen.getByRole('button', { name: 'Get object point clouds' })

const renderFetched = async (objects: Parameters<typeof stageObjects>[0]) => {
	stageObjects(objects)
	const view = render(Subject, { props: PROPS })
	await userEvent.click(getButton())
	return view
}

const stageObjects = (data: QueryData<VisionClient, 'getObjectPointClouds'>) => {
	stageQuery(VisionClient, 'getObjectPointClouds', { data })
}

describe('<GetObjectPointCloudsWidget>', () => {
	beforeEach(() => {
		stageResourceStatuses([
			resourceStatus({ name: 'cam-1', subtype: 'camera' }),
			resourceStatus({ name: 'cam-2', subtype: 'camera' }),
		])
	})

	it('fetches nothing until Get object point clouds is pressed', async () => {
		render(Subject, { props: PROPS })

		expect(objectsQuery().options.enabled).toBe(false)
		expect(objectsQuery().fetches).toBe(0)

		await userEvent.click(getButton())

		expect(objectsQuery().fetches).toBe(1)
	})

	it('reads Objects as - with the fetch hint before a fetch', () => {
		render(Subject, { props: PROPS })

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

	it('renders its own Camera row and sends the first camera by default', () => {
		render(Subject, { props: PROPS })

		expect(screen.getByRole('combobox', { name: 'Camera' })).toBeInTheDocument()
		expect(objectsQuery().args).toEqual(['cam-1'])
	})

	it('hides the Camera row and sends cameraName when a host sets it', () => {
		render(Subject, { props: { ...PROPS, cameraName: 'cam-2' } })

		expect(screen.queryByRole('combobox', { name: 'Camera' })).not.toBeInTheDocument()
		expect(objectsQuery().args).toEqual(['cam-2'])
	})

	it('sends the empty name for the default camera when a host sets it', () => {
		render(Subject, { props: { ...PROPS, cameraName: '' } })

		expect(screen.queryByRole('combobox', { name: 'Camera' })).not.toBeInTheDocument()
		expect(objectsQuery().args).toEqual([''])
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
		holdRefetches('getObjectPointClouds')
		stageObjects([objectWithNoPoints])
		render(Subject, { props: PROPS })
		await userEvent.click(getButton())
		await refetchCall('getObjectPointClouds').resolve()
		const button = getButton()
		await userEvent.click(button)

		await userEvent.click(button)

		expect(button).toBeDisabled()
		expect(button).not.toHaveAttribute('disabled')
		expect(button).not.toHaveAttribute('aria-busy')
		expect(button).toHaveAccessibleDescription(
			'Wait for the object point clouds in flight to finish.'
		)
		expect(objectsQuery().fetches).toBe(2)
	})

	it('says it is getting object point clouds while a fetch is in flight', async () => {
		holdRefetches('getObjectPointClouds')
		stageObjects([objectWithNoPoints])
		render(Subject, { props: PROPS })
		await userEvent.click(getButton())
		await refetchCall('getObjectPointClouds').resolve()
		await userEvent.click(getButton())

		expect(screen.getByTestId('status-line')).toHaveTextContent('Getting object point clouds.')
	})

	it('shows the query error in the section error indicator', async () => {
		holdRefetches('getObjectPointClouds')
		render(Subject, { props: PROPS })
		await userEvent.click(getButton())
		await refetchCall('getObjectPointClouds').reject(new Error('no camera'))

		expect(
			screen.getByRole('button', { name: 'GetObjectPointClouds: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})

	it('says a failed fetch failed', async () => {
		stageQuery(VisionClient, 'getObjectPointClouds', { error: new Error('no camera') })
		render(Subject, { props: PROPS })

		await userEvent.click(getButton())

		await vi.waitFor(() =>
			expect(screen.getByTestId('status-line')).toHaveTextContent('Get object point clouds failed')
		)
	})
})
