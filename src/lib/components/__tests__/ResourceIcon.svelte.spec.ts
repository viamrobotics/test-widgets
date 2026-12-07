import '../../../app.css'
import { mdiCheck } from '@mdi/js'
import { render } from '@testing-library/svelte'
import { Icon } from '@viamrobotics/prime-ui'
import { ViamComponent, ViamService } from '@viamrobotics/prime-ui/icons'
import { describe, expect, it } from 'vitest'

import ResourceIcon from '../ResourceIcon.svelte'

function readPaths(container: HTMLElement) {
	return [...container.querySelectorAll('path')].map((path) => path.getAttribute('d'))
}

describe('<ResourceIcon>', () => {
	it.each([
		{ type: 'component', glyph: ViamComponent },
		{ type: 'service', glyph: ViamService },
	])('draws the Viam $type glyph', ({ type, glyph }) => {
		const drawn = readPaths(render(ResourceIcon, { props: { type } }).container)
		const expected = readPaths(render(Icon, { props: { icon: glyph } }).container)

		expect(drawn).not.toHaveLength(0)
		expect(drawn).toEqual(expected)
	})

	it('draws the check placeholder for other types', () => {
		const { container } = render(ResourceIcon, { props: { type: 'other' } })

		expect(readPaths(container)).toEqual([mdiCheck])
	})

	it('hides the check placeholder', () => {
		const { container } = render(ResourceIcon, { props: { type: 'other' } })

		expect(getComputedStyle(container.querySelector('svg') ?? container).opacity).toBe('0')
	})

	it('shows the glyph for a component', () => {
		const { container } = render(ResourceIcon, { props: { type: 'component' } })

		expect(getComputedStyle(container.querySelector('svg') ?? container).opacity).toBe('1')
	})
})
