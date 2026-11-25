import { render, screen } from '@testing-library/svelte'
import { describe, expect, it } from 'vitest'

import Subject from '../HomedReadout.svelte'

describe('Gantry HomedReadout', () => {
	it('reads a dash with no status dot before Home has returned', () => {
		render(Subject, { isHomed: undefined })

		expect(screen.getByRole('group', { name: 'Homed' })).toHaveTextContent('-')
		expect(screen.queryByRole('img')).not.toBeInTheDocument()
	})

	it('reads Yes with a Homed status dot after a Home that homed', () => {
		render(Subject, { isHomed: true })

		expect(screen.getByRole('group', { name: 'Homed' })).toHaveTextContent('Yes')
		expect(screen.getByRole('img', { name: 'Homed' })).toBeInTheDocument()
	})

	it('reads No with a Not homed status dot after a Home that did not home', () => {
		render(Subject, { isHomed: false })

		expect(screen.getByRole('group', { name: 'Homed' })).toHaveTextContent('No')
		expect(screen.getByRole('img', { name: 'Not homed' })).toBeInTheDocument()
	})
})
