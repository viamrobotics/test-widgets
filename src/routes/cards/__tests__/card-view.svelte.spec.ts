import { render, screen, within } from '@testing-library/svelte'
import { userEvent } from '@testing-library/user-event'
import { robotApi } from '@viamrobotics/sdk'
import { afterEach, describe, expect, it, vi } from 'vitest'

import Subject from '../card-view.svelte'

const sdk = vi.hoisted(() => ({ connection: 'connected' }))

function configuringResourceStatus(name: string, subtype: string, type = 'component') {
	return {
		name: { name, namespace: 'rdk', type, subtype },
		state: robotApi.ResourceStatus_State.CONFIGURING,
		revision: '1',
		error: '',
	}
}

function sidebar() {
	return within(screen.getByRole('navigation', { name: 'Resources' }))
}

function cardTitle() {
	return screen.getByRole('heading', { level: 1 })
}

vi.mock('@viamrobotics/svelte-sdk', async (importOriginal) => ({
	...(await importOriginal<typeof import('@viamrobotics/svelte-sdk')>()),
	useConnectionStatus: () => ({
		get current() {
			return sdk.connection
		},
	}),
	useMachineStatus: () => ({
		query: { isPending: false, error: undefined },
		current: {
			resources: [
				configuringResourceStatus('motor-1', 'motor'),
				configuringResourceStatus('arm-1', 'arm'),
				configuringResourceStatus('builtin', 'motion', 'service'),
				configuringResourceStatus('data', 'data_manager', 'service'),
				configuringResourceStatus('sensor-1', 'sensor'),
			],
		},
	}),
}))

afterEach(() => {
	sdk.connection = 'connected'
})

describe('Card view', () => {
	it('lists the shown resources, with the builtin motion service and without the data manager', () => {
		render(Subject, { partID: 'part-1' })

		expect(sidebar().getByRole('heading', { name: 'Components' })).toBeVisible()
		expect(sidebar().getByRole('button', { name: /^builtin / })).toBeVisible()
		expect(sidebar().queryByRole('button', { name: /^data / })).toBeNull()
	})

	it('shows the first resource in the sidebar when none is selected', () => {
		render(Subject, { partID: 'part-1' })

		expect(cardTitle()).toHaveTextContent('arm-1')
		expect(sidebar().getByRole('button', { name: /^arm-1 / })).toHaveAttribute(
			'aria-current',
			'true'
		)
	})

	it('shows the card of the resource picked in the sidebar', async () => {
		const user = userEvent.setup()
		render(Subject, { partID: 'part-1' })

		await user.click(sidebar().getByRole('button', { name: /^motor-1 / }))

		expect(cardTitle()).toHaveTextContent('motor-1')
		expect(screen.getByText('Resource is configuring...')).toBeVisible()
	})

	it("switches between a resource's recipes and names the file each one renders", async () => {
		const user = userEvent.setup()
		render(Subject, { partID: 'part-1', selectedKey: 'rdk:component:motor/motor-1' })
		expect(screen.getByText('src/routes/recipes/motor/test-card.svelte')).toBeVisible()

		await user.click(screen.getByRole('radio', { name: 'Control interface' }))

		expect(screen.getByText('src/routes/recipes/motor/control-interface.svelte')).toBeVisible()
	})

	it('links the recipe docs page of the resource', () => {
		render(Subject, { partID: 'part-1', selectedKey: 'rdk:component:motor/motor-1' })

		expect(screen.getByRole('link', { name: 'Recipe docs' })).toHaveAttribute(
			'href',
			'https://viamrobotics.github.io/test-widgets/recipes/motor/'
		)
	})

	it('draws no recipe toggle for a resource with one recipe', () => {
		render(Subject, { partID: 'part-1', selectedKey: 'rdk:component:sensor/sensor-1' })

		expect(screen.queryByRole('radiogroup', { name: 'Recipe' })).toBeNull()
		expect(screen.getByText('src/routes/recipes/sensor/test-card.svelte')).toBeVisible()
	})

	it('says it is connecting until the machine connects', () => {
		sdk.connection = 'connecting'

		render(Subject, { partID: 'part-1' })

		expect(screen.getByText('Connecting to machine...')).toBeVisible()
	})
})
