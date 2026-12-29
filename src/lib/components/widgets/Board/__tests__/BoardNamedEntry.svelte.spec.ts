import { render, screen, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { createRawSnippet, flushSync, mount, unmount } from 'svelte'
import { describe, expect, it, onTestFinished, vi } from 'vitest'

import Subject from '../BoardNamedEntry.svelte'

const body = createRawSnippet(() => ({ render: () => '<p>The row body</p>' }))

const noStatus = { text: '', isFailure: false }

function mountList(names: string[]) {
	const parent = document.createElement('div')
	parent.innerHTML = '<form><input aria-label="Add field" /></form>'
	document.body.append(parent)
	const entries = new Map<string, ReturnType<typeof mount>>()
	function remove(name: string) {
		const entry = entries.get(name)
		if (entry === undefined) throw new Error(`No entry named ${name}`)
		entries.delete(name)
		void unmount(entry)
	}

	for (const name of names) {
		entries.set(
			name,
			mount(Subject, {
				target: parent,
				props: {
					name,
					removeLabel: `Remove ${name}`,
					children: body,
					status: noStatus,
					onremove: () => {
						remove(name)
					},
				},
			})
		)
	}

	flushSync()
	onTestFinished(() => {
		for (const entry of entries.values()) void unmount(entry)
		parent.remove()
	})
}

describe('BoardNamedEntry', () => {
	it('draws the name as the heading of a group named by it, around the body', () => {
		render(Subject, {
			props: {
				name: '11',
				removeLabel: 'Remove pin 11',
				status: noStatus,
				children: body,
				onremove: () => {},
			},
		})

		const group = screen.getByRole('group', { name: '11' })

		expect(within(group).getByRole('heading', { level: 4, name: '11' }), 'heading').toBeVisible()
		expect(within(group).getByText('The row body'), 'body').toBeVisible()
	})

	it('draws the status and the value between the name and Remove, with no body', () => {
		const value = createRawSnippet(() => ({ render: () => '<p>The value</p>' }))
		const status = { text: 'Not polling', isFailure: true }
		render(Subject, {
			props: { name: 'a1', removeLabel: 'Remove a1', status, value, onremove: () => {} },
		})

		const line = screen.getByTestId('status-line')
		const text = screen.getByText('The value')

		expect(line).toHaveTextContent('a1: Not polling')
		expect(line).toHaveClass('text-danger-dark')
		expect(
			screen.getByRole('heading', { name: 'a1' }).nextElementSibling,
			'after name'
		).toContainElement(line)
		expect(text.previousElementSibling, 'after the status').toContainElement(line)
		expect(text.nextElementSibling, 'before Remove').toBe(
			screen.getByRole('button', { name: 'Remove a1' })
		)
	})

	it('calls onremove once for a press of Remove', async () => {
		const onremove = vi.fn()
		render(Subject, {
			props: {
				name: '11',
				removeLabel: 'Remove pin 11',
				status: noStatus,
				onremove,
				children: body,
			},
		})

		await userEvent.click(screen.getByRole('button', { name: 'Remove pin 11' }))

		expect(onremove).toHaveBeenCalledTimes(1)
	})

	it("moves focus to the next row's Remove when a row is removed", async () => {
		mountList(['a', 'b', 'c'])

		await userEvent.click(screen.getByRole('button', { name: 'Remove a' }))

		expect(screen.getByRole('button', { name: 'Remove b' })).toHaveFocus()
	})

	it("moves focus to the previous row's Remove when the last row is removed", async () => {
		mountList(['a', 'b', 'c'])

		await userEvent.click(screen.getByRole('button', { name: 'Remove c' }))

		expect(screen.getByRole('button', { name: 'Remove b' })).toHaveFocus()
	})

	it('moves focus to the add field when the only row is removed', async () => {
		mountList(['a'])

		await userEvent.click(screen.getByRole('button', { name: 'Remove a' }))

		expect(screen.getByRole('textbox', { name: 'Add field' })).toHaveFocus()
	})
})
