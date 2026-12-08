import '../../../../../app.css'

import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import SlamMap2D from '#lib/components/Slam/map2d/index.svelte'
import { describe, expect, it } from 'vitest'

function renderMap(props: { legendOpen?: boolean; helpers?: boolean } = {}) {
	return render(SlamMap2D, { props: { onclick: () => {}, ...props } })
}

function legendButton() {
	return screen.getByRole('button', { name: 'Legend' })
}

describe('SlamMap2D legend', () => {
	it.each([
		{ legendOpen: undefined, expanded: 'true' },
		{ legendOpen: true, expanded: 'true' },
		{ legendOpen: false, expanded: 'false' },
	])(
		'starts with aria-expanded $expanded when legendOpen is $legendOpen',
		({ legendOpen, expanded }) => {
			renderMap({ legendOpen })

			expect(legendButton()).toHaveAttribute('aria-expanded', expanded)
		}
	)

	it('names the legend as one group, holding the axes', () => {
		renderMap()

		const groups = screen.getAllByRole('group')

		expect(groups).toHaveLength(1)
		expect(groups[0]).toHaveAccessibleName('Map legend')
		expect(groups[0]?.textContent).toContain('x axis')
	})

	it('lets the person open a collapsed legend', async () => {
		const user = userEvent.setup()
		renderMap({ legendOpen: false })

		await user.click(legendButton())

		expect(legendButton()).toHaveAttribute('aria-expanded', 'true')
	})

	it('keeps the legend as the person left it when legendOpen changes after they toggle', async () => {
		const user = userEvent.setup()
		const { rerender } = renderMap({ legendOpen: false })
		await user.click(legendButton())
		await user.click(legendButton())

		await rerender({ legendOpen: true })

		expect(legendButton()).toHaveAttribute('aria-expanded', 'false')
	})

	it('names the grid scale when helpers are drawn', () => {
		renderMap({ helpers: true })

		expect(screen.getByText('Grid set to 1 meter')).toBeInTheDocument()
	})

	it('leaves the grid scale out when helpers are not drawn', () => {
		renderMap({ helpers: false })

		expect(screen.queryByText('Grid set to 1 meter')).not.toBeInTheDocument()
	})
})
