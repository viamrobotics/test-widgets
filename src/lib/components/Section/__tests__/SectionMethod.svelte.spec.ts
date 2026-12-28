import { render, screen } from '@testing-library/svelte'
import { ResourceTriplets } from '#lib/resource-triplet.js'
import { describe, expect, it } from 'vitest'

import { Section } from '..'

describe('<Section.Method>', () => {
	it('links the method name to its docs when given the deprecated `api`', () => {
		render(Section.Method, { method: 'GetPosition', api: ResourceTriplets.Servo })

		expect(screen.getByRole('link', { name: 'GetPosition' })).toHaveAttribute(
			'href',
			'https://docs.viam.com/reference/apis/components/servo/#getposition'
		)
	})

	it('draws the method name as plain text without `api`', () => {
		render(Section.Method, { method: 'GetPosition' })

		expect(screen.getByText('GetPosition')).toBeInTheDocument()
		expect(screen.queryByRole('link')).not.toBeInTheDocument()
	})
})
