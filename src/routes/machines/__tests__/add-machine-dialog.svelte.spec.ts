import { render, screen } from '@testing-library/svelte'
import { userEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type { MachineConfigs } from '../machine-config'

import Subject from '../add-machine-dialog.svelte'

const pastedSnippet = `const host = 'rover-main.abc123.viam.cloud';
credentials: { type: 'api-key', payload: 'secret-key', authEntity: 'key-id' },`

function renderSubject() {
	const add = vi.fn()
	const onadded = vi.fn()
	const machines: MachineConfigs = {
		current: [],
		add,
		remove: vi.fn(),
		isEnvConfig: (name) => name === 'kitchen-sink',
	}

	render(Subject, { open: true, machines, onadded })
	return { add, onadded }
}

function field(name: string) {
	return screen.getByRole('textbox', { name: new RegExp(`^${name}`, 'u') })
}

async function paste(user: ReturnType<typeof userEvent.setup>, text: string) {
	await user.click(screen.getByRole('textbox', { name: /CONNECT tab/u }))
	await user.paste(text)
}

describe('Add machine dialog', () => {
	it('fills the fields from a pasted code sample and says what it found', async () => {
		const user = userEvent.setup()
		renderSubject()

		await paste(user, pastedSnippet)

		expect(field('Name')).toHaveValue('rover-main')
		expect(field('Host')).toHaveValue('rover-main.abc123.viam.cloud')
		expect(field('API key ID')).toHaveValue('key-id')
		expect(screen.getByText('Found host, API key ID, and API key')).toBeVisible()
	})

	it('asks for the part ID the code sample leaves out', async () => {
		const user = userEvent.setup()
		const { add } = renderSubject()
		await paste(user, pastedSnippet)

		await user.click(screen.getByRole('button', { name: 'Add and connect' }))

		expect(add).not.toHaveBeenCalled()
		expect(field('Part ID')).toHaveAttribute('aria-invalid', 'true')
		expect(screen.getByText("Enter the part ID from the machine's CONNECT tab.")).toBeVisible()
	})

	it('adds the machine and connects to it', async () => {
		const user = userEvent.setup()
		const { add, onadded } = renderSubject()
		await paste(user, pastedSnippet)
		await user.type(field('Part ID'), 'part-9')

		await user.click(screen.getByRole('button', { name: 'Add and connect' }))

		expect(add).toHaveBeenCalledWith([
			{
				name: 'rover-main',
				host: 'rover-main.abc123.viam.cloud',
				partId: 'part-9',
				signalingAddress: 'https://app.viam.com:443',
				apiKeyId: 'key-id',
				apiKeyValue: 'secret-key',
				serviceHost: undefined,
				disableSessions: undefined,
			},
		])

		expect(onadded).toHaveBeenCalledWith('rover-main')
	})

	it('refuses the name of a machine from .env.local', async () => {
		const user = userEvent.setup()
		const { add } = renderSubject()
		await user.type(field('Name'), 'kitchen-sink')

		await user.click(screen.getByRole('button', { name: 'Add and connect' }))

		expect(add).not.toHaveBeenCalled()
		expect(screen.getByText('A machine from .env.local already has this name.')).toBeVisible()
	})

	it('adds every machine of a pasted VITE_PLAYGROUND_ROBOTS value at once', async () => {
		const user = userEvent.setup()
		const { add, onadded } = renderSubject()
		const config = { host: 'h', partId: 'p', signalingAddress: 's' }
		await paste(user, JSON.stringify({ bench: config, rover: config }))

		await user.click(screen.getByRole('button', { name: 'Add 2 machines' }))

		expect(add).toHaveBeenCalledWith([
			{ name: 'bench', ...config },
			{ name: 'rover', ...config },
		])

		expect(onadded).toHaveBeenCalledWith('bench')
	})
})
