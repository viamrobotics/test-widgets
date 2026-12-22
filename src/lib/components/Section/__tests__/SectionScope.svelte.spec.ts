import { fireEvent, render, screen, within } from '@testing-library/svelte'
import { describe, expect, it } from 'vitest'

import { failedQuery, loadingQuery, namedError, successQuery } from './fixtures/section-errors'
import Hosted from './SectionScope.spec.svelte'
import HostedControl from './SectionScopeControl.spec.svelte'
import Nested from './SectionScopeNested.spec.svelte'

function notPowered() {
	return namedError('RpcError', 'motor is not powered')
}

function header() {
	return within(screen.getByTestId('pane-header'))
}

function body() {
	return within(screen.getByTestId('pane-body'))
}

function inner() {
	return within(screen.getByTestId('inner'))
}

function indicatorNames() {
	return screen
		.getAllByRole('button', { name: /error/u })
		.map((button) => button.getAttribute('aria-label'))
}

describe('<ApiSection> inside a host <Section.Scope>', () => {
	it('renders its body only, with no heading row or subheading', () => {
		render(Hosted)

		expect(body().getByRole('button', { name: 'Execute' })).toBeInTheDocument()
		expect(body().queryByRole('heading')).not.toBeInTheDocument()
		expect(body().queryByRole('button', { name: /error/u })).not.toBeInTheDocument()
		expect(screen.queryByText('Move continuously')).not.toBeInTheDocument()
	})

	it("draws its actions in the body, since the host's header owns the heading row", () => {
		render(Hosted)

		expect(body().getByRole('button', { name: 'Copy result' })).toBeInTheDocument()
		expect(header().queryByRole('button', { name: 'Copy result' })).not.toBeInTheDocument()
	})

	it("hands its method to the host's header as plain text beside a docs link", () => {
		render(Hosted)

		expect(header().getByRole('heading', { name: 'SetPower' })).toBeInTheDocument()
		expect(header().queryByRole('link', { name: 'SetPower' })).not.toBeInTheDocument()
		expect(header().getByRole('link', { name: 'SetPower docs' })).toHaveAttribute(
			'href',
			'https://docs.viam.com/reference/apis/components/motor/#setpower'
		)
	})

	it("raises its mutation error on the host's indicator", async () => {
		const { rerender } = render(Hosted)
		expect(header().getByRole('button', { name: 'SetPower: No errors' })).toBeInTheDocument()

		await rerender({ mutationError: notPowered() })

		const indicator = header().getByRole('button', { name: 'SetPower: 1 error, copy to clipboard' })
		await fireEvent.focusIn(indicator)
		expect(screen.getByText('RpcError: motor is not powered')).toBeInTheDocument()
	})

	it('withdraws its method and errors from the host when it unmounts', async () => {
		const { rerender } = render(Hosted, { mutationError: notPowered() })

		await rerender({ mutationError: notPowered(), showBody: false })

		expect(header().queryByRole('link', { name: 'SetPower docs' })).not.toBeInTheDocument()
		expect(header().getByRole('button', { name: 'No errors' })).toBeInTheDocument()
	})
})

describe('<ControlSection>', () => {
	it('draws its title and its indicator when no host scope sits above it', () => {
		render(HostedControl, { isHosted: false })

		expect(body().getByRole('heading', { name: 'Quick move' })).toBeInTheDocument()
		expect(body().getByRole('button', { name: 'Quick move: No errors' })).toBeInTheDocument()
	})

	it("hands its title to the host's header, with no heading row of its own and no docs link", () => {
		render(HostedControl)

		expect(body().getByRole('button', { name: 'Forward' })).toBeInTheDocument()
		expect(body().queryByRole('heading')).not.toBeInTheDocument()
		expect(body().queryByRole('button', { name: /error/u })).not.toBeInTheDocument()
		expect(header().getByRole('heading', { name: 'Quick move' })).toBeInTheDocument()
		expect(header().queryByRole('link')).not.toBeInTheDocument()
	})

	it("raises its errors on the host's indicator under its title", async () => {
		const { rerender } = render(HostedControl)
		expect(header().getByRole('button', { name: 'Quick move: No errors' })).toBeInTheDocument()

		await rerender({ mutationError: notPowered() })

		const indicator = header().getByRole('button', {
			name: 'Quick move: 1 error, copy to clipboard',
		})

		await fireEvent.focusIn(indicator)
		expect(screen.getByText('RpcError: motor is not powered')).toBeInTheDocument()
	})

	it('withdraws its title and errors from the host when it unmounts', async () => {
		const { rerender } = render(HostedControl, { mutationError: notPowered() })

		await rerender({ mutationError: notPowered(), showBody: false })

		expect(header().getByRole('heading')).toHaveTextContent('')
		expect(header().getByRole('button', { name: 'No errors' })).toBeInTheDocument()
	})
})

describe('<Section.Loading>', () => {
	it('shows on the first load', () => {
		render(Hosted, { queries: [loadingQuery()] })

		expect(body().getByRole('progressbar', { name: 'Loading' })).toBeInTheDocument()
	})

	it('keeps the controls drawn and marks them busy on the first load', () => {
		render(Hosted, { queries: [loadingQuery()] })

		expect(body().getByRole('button', { name: 'Execute' }).closest('[aria-busy]')).toHaveAttribute(
			'aria-busy',
			'true'
		)
	})

	it('hides once the first load succeeds', async () => {
		const { rerender } = render(Hosted, { queries: [loadingQuery()] })

		await rerender({ queries: [successQuery()] })

		expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
	})

	it('stays hidden while a query that failed refetches', async () => {
		const { rerender } = render(Hosted, { queries: [failedQuery(notPowered())] })

		await rerender({ queries: [loadingQuery()] })

		expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
		expect(
			header().getByRole('button', { name: 'SetPower: 1 error, copy to clipboard' })
		).toBeInTheDocument()
	})
})

describe('<Section.Loading> above a <ControlSection>', () => {
	it("draws the control's first load in the host header, and nowhere else", () => {
		render(HostedControl, { queries: [loadingQuery()] })

		expect(header().getByRole('progressbar', { name: 'Loading' })).toBeInTheDocument()
		expect(body().queryByRole('progressbar')).not.toBeInTheDocument()
		expect(body().getByRole('button', { name: 'Forward' }).closest('[aria-busy]')).toHaveAttribute(
			'aria-busy',
			'true'
		)
	})

	it('hides once the control has loaded', async () => {
		const { rerender } = render(HostedControl, { queries: [loadingQuery()] })

		await rerender({ queries: [successQuery()] })

		expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
	})
})

describe('createSectionScope through a host <Section.Scope>', () => {
	it("keeps the scope's own method over the method a section registers", () => {
		render(Hosted, { scopeMethod: 'GetPosition' })

		expect(header().getByRole('heading', { name: 'GetPosition' })).toBeInTheDocument()
		expect(header().getByRole('link', { name: 'GetPosition docs' })).toHaveAttribute(
			'href',
			'https://docs.viam.com/reference/apis/components/motor/#getposition'
		)
	})

	it('uses an explicit docs URL over the one built from the API and method', () => {
		render(Hosted, { scopeDocsHref: 'https://example.com/set-power' })

		expect(header().getByRole('link', { name: 'SetPower docs' })).toHaveAttribute(
			'href',
			'https://example.com/set-power'
		)
	})
})

describe('<ApiSection> nested in another <ApiSection>', () => {
	it('keeps its own heading row and indicator', () => {
		render(Nested)

		expect(inner().getByRole('heading', { name: 'IsPowered' })).toBeInTheDocument()
		expect(inner().getByRole('button', { name: 'IsPowered: No errors' })).toBeInTheDocument()
		expect(indicatorNames()).toEqual(['IsMoving: No errors', 'IsPowered: No errors'])
	})

	it('raises its mutation error on its own indicator, not the outer one', async () => {
		const { rerender } = render(Nested)

		await rerender({ innerError: notPowered() })

		expect(
			inner().getByRole('button', { name: 'IsPowered: 1 error, copy to clipboard' })
		).toBeInTheDocument()

		expect(indicatorNames()).toEqual([
			'IsMoving: No errors',
			'IsPowered: 1 error, copy to clipboard',
		])
	})
})
