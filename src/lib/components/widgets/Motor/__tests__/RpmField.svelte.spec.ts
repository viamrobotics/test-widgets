import type { ComponentProps } from 'svelte'

import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import Subject from '../RpmField.svelte'

function renderSubject(props: Partial<ComponentProps<typeof Subject>>) {
	render(Subject, { hint: 'Speed in revolutions per minute.', ...props })
}

describe('Motor RpmField', () => {
	it('shows no error for an RPM inside the limit', () => {
		renderSubject({ value: 50, maxRpm: 100 })

		expect(screen.getByRole('spinbutton', { name: 'RPM' })).not.toHaveAttribute(
			'aria-invalid',
			'true'
		)

		expect(screen.queryByRole('alert')).not.toBeInTheDocument()
	})

	it('flags an empty field and describes the field with the error', async () => {
		renderSubject({ value: 50 })

		const field = screen.getByRole('spinbutton', { name: 'RPM' })
		await userEvent.clear(field)

		expect(screen.getByRole('alert')).toHaveTextContent('Enter an RPM of 0 or more.')
		expect(field).toHaveAccessibleDescription(expect.stringContaining('Enter an RPM of 0 or more.'))
	})

	it('flags a negative RPM', () => {
		renderSubject({ value: -5 })

		expect(screen.getByRole('alert')).toHaveTextContent('Enter an RPM of 0 or more.')
	})

	it('flags an RPM over the limit and keeps the typed value', async () => {
		renderSubject({ value: 50, maxRpm: 100 })

		const field = screen.getByRole('spinbutton', { name: 'RPM' })
		await userEvent.clear(field)
		await userEvent.type(field, '150')

		expect(screen.getByRole('alert')).toHaveTextContent(
			"RPM cannot exceed the motor's limit of 100."
		)

		expect(field).toHaveValue(150)
	})

	it.each([0, -3])('ignores a configured limit of %s', (maxRpm) => {
		renderSubject({ value: 5000, maxRpm })

		expect(screen.queryByRole('alert')).not.toBeInTheDocument()
	})
})
