import { describe, expect, it } from 'vitest'

import { boundGuestLayout } from '../bound-guest-layout'

describe('boundGuestLayout', () => {
	it.each([
		{
			name: 'caps a minWidth wider than 320',
			stated: { minWidth: 400 },
			bounded: { minWidth: 320 },
		},
		{
			name: 'keeps a minWidth of exactly 320',
			stated: { minWidth: 320 },
			bounded: { minWidth: 320 },
		},
		{
			name: 'keeps a minWidth of exactly 0',
			stated: { minWidth: 0 },
			bounded: { minWidth: 0 },
		},
		{
			name: 'keeps a minHeight of exactly 0',
			stated: { minHeight: 0 },
			bounded: { minHeight: 0 },
		},
		{
			name: 'drops a minWidth that is not a number',
			stated: { minWidth: Number.NaN, minHeight: 100 },
			bounded: { minHeight: 100 },
		},
		{
			name: 'drops a negative minWidth',
			stated: { minWidth: -1, idealWidth: 10 },
			bounded: { idealWidth: 10 },
		},
		{
			name: 'drops an infinite minWidth rather than capping it',
			stated: { minWidth: Number.POSITIVE_INFINITY },
			bounded: {},
		},
		{
			name: 'drops a negative minHeight',
			stated: { minHeight: -5 },
			bounded: {},
		},
		{
			name: 'drops an infinite idealHeight',
			stated: { idealHeight: Number.POSITIVE_INFINITY },
			bounded: {},
		},
		{
			name: 'drops a negative idealWidth',
			stated: { idealWidth: -200 },
			bounded: {},
		},
		{
			name: 'drops an idealWidth that is not a number',
			stated: { idealWidth: Number.NaN },
			bounded: {},
		},
		{
			name: 'drops an infinite idealWidth',
			stated: { idealWidth: Number.POSITIVE_INFINITY },
			bounded: {},
		},
		{
			name: 'keeps an idealWidth of 200',
			stated: { idealWidth: 200 },
			bounded: { idealWidth: 200 },
		},
		{
			name: 'keeps a minWidth of 320 or less',
			stated: { minWidth: 240 },
			bounded: { minWidth: 240 },
		},
		{
			name: 'raises idealWidth to the capped minWidth',
			stated: { minWidth: 400, idealWidth: 280 },
			bounded: { minWidth: 320, idealWidth: 320 },
		},
		{
			name: 'keeps an idealWidth wider than the minWidth',
			stated: { minWidth: 240, idealWidth: 480 },
			bounded: { minWidth: 240, idealWidth: 480 },
		},
		{
			name: 'raises idealHeight to minHeight',
			stated: { minHeight: 200, idealHeight: 120 },
			bounded: { minHeight: 200, idealHeight: 200 },
		},
		{
			name: 'leaves a tall minHeight uncapped',
			stated: { minHeight: 2000 },
			bounded: { minHeight: 2000 },
		},
		{
			name: 'keeps ideals alone when no minimum is stated',
			stated: { idealWidth: 500, idealHeight: 90 },
			bounded: { idealWidth: 500, idealHeight: 90 },
		},
		{
			name: 'keeps an ideal on one axis alone when the other axis states a minimum',
			stated: { idealWidth: 100, minHeight: 50 },
			bounded: { idealWidth: 100, minHeight: 50 },
		},
		{
			name: 'returns an empty layout for an empty one',
			stated: {},
			bounded: {},
		},
	])('$name', ({ stated, bounded }) => {
		expect(boundGuestLayout(stated)).toStrictEqual(bounded)
	})
})
