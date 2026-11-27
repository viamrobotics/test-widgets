import { describe, expect, it } from 'vitest'

import { getPanoCoverageFromXmp } from '../get-pano-coverage-from-xmp'

const FULL_SPHERE = {
	kind: 'gpano',
	phiStart: 0,
	phiLength: 6.283_185_307_179_586,
	thetaStart: 0,
	thetaLength: 3.141_592_653_589_793,
}

const gpano = (overrides: Record<string, string | undefined> = {}) => ({
	'GPano:ProjectionType': 'equirectangular',
	'GPano:FullPanoWidthPixels': '1920',
	'GPano:FullPanoHeightPixels': '645',
	'GPano:CroppedAreaImageWidthPixels': '1920',
	'GPano:CroppedAreaImageHeightPixels': '190',
	'GPano:CroppedAreaLeftPixels': '0',
	'GPano:CroppedAreaTopPixels': '227',
	...overrides,
})

describe('getPanoCoverageFromXmp', () => {
	it('returns null when there is no XMP', () => {
		expect(getPanoCoverageFromXmp(null)).toBeNull()
	})

	it('returns null for a non-panorama image', () => {
		expect(getPanoCoverageFromXmp({ 'viam:other': 'true' })).toBeNull()
	})

	it('maps viam:equirectangular to a full sphere', () => {
		expect(getPanoCoverageFromXmp({ 'viam:equirectangular': 'true' })).toEqual({
			...FULL_SPHERE,
			kind: 'equirectangular',
		})
	})

	it('prefers viam:equirectangular over GPano fields', () => {
		expect(getPanoCoverageFromXmp({ ...gpano(), 'viam:equirectangular': 'true' })).toEqual({
			...FULL_SPHERE,
			kind: 'equirectangular',
		})
	})

	it('returns null for a GPano projection that is not equirectangular', () => {
		expect(getPanoCoverageFromXmp(gpano({ 'GPano:ProjectionType': 'cylindrical' }))).toBeNull()
	})

	it.each([
		{
			name: 'an equatorial band',
			xmp: gpano(),
			expected: {
				phiStart: 0,
				phiLength: 6.283_185_307_179_586,
				thetaStart: 1.105_645_786_612_221_8,
				thetaLength: 0.925_430_394_080_714_4,
			},
		},
		{
			name: 'a horizontally cropped region',
			xmp: gpano({
				'GPano:FullPanoWidthPixels': '4000',
				'GPano:FullPanoHeightPixels': '2000',
				'GPano:CroppedAreaImageWidthPixels': '1000',
				'GPano:CroppedAreaImageHeightPixels': '500',
				'GPano:CroppedAreaLeftPixels': '1000',
				'GPano:CroppedAreaTopPixels': '750',
			}),
			expected: {
				phiStart: 1.570_796_326_794_896_6,
				phiLength: 1.570_796_326_794_896_6,
				thetaStart: 1.178_097_245_096_172_4,
				thetaLength: 0.785_398_163_397_448_3,
			},
		},
	])('maps $name of the sphere', ({ xmp, expected }) => {
		expect(getPanoCoverageFromXmp(xmp)).toEqual({ kind: 'gpano', ...expected })
	})

	it.each([
		{ name: 'cropped width is 0', overrides: { 'GPano:CroppedAreaImageWidthPixels': '0' } },
		{ name: 'cropped height is 0', overrides: { 'GPano:CroppedAreaImageHeightPixels': '0' } },
		{ name: 'full width is missing', overrides: { 'GPano:FullPanoWidthPixels': undefined } },
		{ name: 'full height is missing', overrides: { 'GPano:FullPanoHeightPixels': undefined } },
		{ name: 'full width is 0', overrides: { 'GPano:FullPanoWidthPixels': '0' } },
		{ name: 'full height is 0', overrides: { 'GPano:FullPanoHeightPixels': '0' } },
		{ name: 'cropped left is missing', overrides: { 'GPano:CroppedAreaLeftPixels': undefined } },
		{ name: 'cropped left is not a number', overrides: { 'GPano:CroppedAreaLeftPixels': 'left' } },
		{ name: 'cropped top is missing', overrides: { 'GPano:CroppedAreaTopPixels': undefined } },
		{ name: 'cropped top is not a number', overrides: { 'GPano:CroppedAreaTopPixels': 'top' } },
	])('falls back to a full sphere when the $name', ({ overrides }) => {
		expect(getPanoCoverageFromXmp(gpano(overrides))).toEqual(FULL_SPHERE)
	})
})
