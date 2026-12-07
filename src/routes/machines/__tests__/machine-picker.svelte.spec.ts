import { render, screen, waitFor } from '@testing-library/svelte'
import { userEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type { MachineConfigs, NamedMachineConfig } from '../machine-config'

import Subject from '../machine-picker.svelte'

function createConfig(name: string): NamedMachineConfig {
	return {
		name,
		host: `${name}.example.com`,
		partId: `${name}-part`,
		signalingAddress: '',
	}
}

function renderSubject() {
	const remove = vi.fn()
	const onaddmachine = vi.fn()
	const machines: MachineConfigs = {
		current: [createConfig('kitchen-sink'), createConfig('bench')],
		add: vi.fn(),
		remove,
		isEnvConfig: (name) => name === 'kitchen-sink',
	}

	render(Subject, {
		machines,
		selectedName: 'kitchen-sink',
		onaddmachine,
		hrefFor: (name) => `/?machine=${name}`,
	})

	return { remove, onaddmachine }
}

async function openPicker(user: ReturnType<typeof userEvent.setup>) {
	await user.click(screen.getByRole('button', { name: 'Machine: kitchen-sink' }))
}

describe('Machine picker', () => {
	it('links each machine and marks the selected one', async () => {
		const user = userEvent.setup()
		renderSubject()

		await openPicker(user)

		expect(screen.getByRole('link', { name: /^bench/u })).toHaveAttribute('href', '/?machine=bench')
		expect(screen.getByRole('link', { name: /^kitchen-sink/u })).toHaveAttribute(
			'aria-current',
			'page'
		)
	})

	it('removes an added machine and keeps no remove button for a .env.local one', async () => {
		const user = userEvent.setup()
		const { remove } = renderSubject()
		await openPicker(user)

		await user.click(screen.getByRole('button', { name: 'Remove bench' }))

		expect(remove).toHaveBeenCalledWith('bench')
		expect(screen.queryByRole('button', { name: 'Remove kitchen-sink' })).toBeNull()
	})

	it('closes and asks to add a machine', async () => {
		const user = userEvent.setup()
		const { onaddmachine } = renderSubject()
		await openPicker(user)

		await user.click(screen.getByRole('button', { name: 'Add machine…' }))

		expect(onaddmachine).toHaveBeenCalledOnce()
		await waitFor(() => {
			expect(screen.queryByRole('dialog', { name: 'Machines' })).toBeNull()
		})
	})
})
