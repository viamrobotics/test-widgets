import { render, screen } from '@testing-library/svelte'
import { describe, expect, it } from 'vitest'

import Subject from '../RttPill.svelte'

describe('RttPill', () => {
	it.each([
		[0, 'badge-success', 'healthy'],
		[49, 'badge-success', 'healthy'],
		[50, 'badge-warning', 'slow'],
		[499, 'badge-warning', 'slow'],
		[500, 'badge-danger', 'failing'],
		[2000, 'badge-danger', 'failing'],
	])('colors %i ms as %s and reads %s', (rtt, variantClass, word) => {
		render(Subject, { rtt })

		expect(screen.getByText(`RTT ${rtt} ms, ${word}`)).toHaveClass('badge', variantClass)
	})

	it('reads RTT - in neutral before any round trip is measured', () => {
		render(Subject, { rtt: undefined })

		expect(screen.getByText('RTT -')).toHaveClass('badge', 'badge-neutral')
	})
})
