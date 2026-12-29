import { describe, expect, it } from 'vitest'

import { customControlTitle } from '../custom-control-title'

describe('customControlTitle', () => {
	it('names the control by the last part of the model triplet', () => {
		expect(customControlTitle('acme:weather:station')).toBe('station Control')
	})

	it.each([
		{ name: 'no model', model: undefined },
		{ name: 'an empty model', model: '' },
		{ name: 'an empty last part', model: 'acme:weather:' },
		{ name: 'a blank last part', model: 'acme:weather:  ' },
	])('reads Custom control for $name', ({ model }) => {
		expect(customControlTitle(model)).toBe('Custom control')
	})
})
