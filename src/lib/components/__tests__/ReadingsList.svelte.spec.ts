import '../../../app.css'

import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { MISSING_VALUE } from '../missing-value'
import Subject from '../ReadingsList.svelte'

const TRUNCATE_LENGTH = 300

describe('<ReadingsList>', () => {
	it('shows a number as a labeled value and an object as pretty-printed JSON', () => {
		const data = {
			gizmos: 8,
			whizzbangs: { enabled: true },
		}

		render(Subject, { data })

		expect(screen.getByRole('group', { name: 'gizmos' })).toHaveTextContent('8')
		expect(screen.getByRole('group', { name: 'whizzbangs' })).toMatchTextContent('"enabled": true')
	})

	it('lists top-level readings in alphanumeric order', () => {
		render(Subject, { data: { b: 8, a: { x: 1 } } })

		const groups = screen.getAllByRole('group')

		expect(groups).toHaveLength(2)
		expect(groups[0]).toHaveAccessibleName('a')
		expect(groups[1]).toHaveAccessibleName('b')
	})

	it('lists the keys of a nested reading in alphanumeric order', () => {
		render(Subject, { data: { a: { b: '2', '1': '0', a: '1' } } })

		expect(screen.getByRole('group', { name: 'a' }).textContent).toMatch(
			/"1": "0",\s*"a": "1",\s*"b": "2"/u
		)
	})

	it('prints an object reading as its pretty-printed JSON with no leading whitespace', () => {
		const data = {
			location: { x: 1, y: 2 },
		}

		const { container } = render(Subject, { data })

		expect(
			container.querySelector('pre')?.textContent,
			'a <pre> has no role, and whitespace between <pre> and <code> would show in its exact text'
		).toBe('{\n  "x": 1,\n  "y": 2\n}')
	})

	it('renders null readings as plain text rather than a code block', () => {
		const data = {
			nearest_fingerprint: null,
		}

		const { container } = render(Subject, { data })
		expect(screen.getByRole('group', { name: 'nearest_fingerprint' })).toMatchTextContent('null')
		expect(container.querySelector('pre')).toBeNull()
	})

	it('draws one empty Readings row and no Copy JSON button when there are no readings', () => {
		render(Subject, { data: {} })

		expect(screen.getAllByRole('group')).toHaveLength(1)
		expect(screen.getByRole('group', { name: 'Readings' })).toHaveTextContent(MISSING_VALUE)
		expect(screen.queryByRole('button', { name: 'Copy JSON' })).toBeNull()
	})

	it('draws the Copy JSON button by default', () => {
		render(Subject, { data: { a: 1 } })
		expect(screen.getByRole('button', { name: 'Copy JSON' })).toBeInTheDocument()
	})

	it('omits the Copy JSON button when showCopy is false', () => {
		render(Subject, { data: { a: 1 }, showCopy: false })
		expect(screen.queryByRole('button', { name: 'Copy JSON' })).toBeNull()
	})

	it('copies all of the data as pretty-printed JSON from the Copy JSON button', async () => {
		const writeText = vi.spyOn(globalThis.navigator.clipboard, 'writeText')
		writeText.mockResolvedValue()
		const data = { gizmos: 8, whizzbangs: { enabled: true }, status: 'ok' }
		render(Subject, { data })

		await userEvent.click(screen.getByRole('button', { name: 'Copy JSON' }))

		expect(writeText).toHaveBeenCalledExactlyOnceWith(JSON.stringify(data, null, 2))
	})

	it('cuts a string reading longer than 300 characters', () => {
		const status = 'x'.repeat(400)

		render(Subject, { data: { status }, showCopy: false })

		const drawn = screen.getByRole('group', { name: 'status' }).textContent.trim()
		expect(drawn, 'the unit truncates a string reading to 300 characters').toHaveLength(
			TRUNCATE_LENGTH
		)

		expect(drawn).toMatch(/\.\.\.$/u)
	})

	it('draws a plain string reading as text', () => {
		render(Subject, { data: { status: 'idle' }, showCopy: false })

		expect(screen.getByRole('group', { name: 'status' })).toHaveTextContent('"idle"')
		expect(screen.queryByRole('img')).toBeNull()
	})

	it('draws a data:image string as an img labeled by its key', () => {
		const data = {
			image:
				'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=',
		}

		render(Subject, { data })

		const image = screen.getByRole('img', { name: 'image' })
		expect(image).toHaveAttribute('src', data.image)
	})
})
