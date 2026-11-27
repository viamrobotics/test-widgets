import { describe, expect, it } from 'vitest'

import { groupDiscoveries } from '../group-discoveries'
import {
	fakeServices,
	hueAxes,
	loneIndexed,
	makeConfig,
	onvifStreams,
	upnpEndpoints,
	webcamModes,
} from './__fixtures__/discoveries-config'

const CAMERA = 'rdk:component:camera'

describe('groupDiscoveries', () => {
	it('groups webcam IntegratedCamera-0 to -5 into one resource', () => {
		const result = groupDiscoveries(webcamModes)

		expect(result).toHaveLength(1)
		expect(result[0]?.name).toBe('IntegratedCamera')
		expect(result[0]?.variants).toEqual(webcamModes)
	})

	it('groups ONVIF -url0 and -url1 under the stem', () => {
		const result = groupDiscoveries(onvifStreams)

		expect(result.map((resource) => resource.name)).toEqual(['amcrest'])
		expect(result[0]?.variants).toHaveLength(2)
	})

	it('keeps same-model configs without a trailing index apart', () => {
		expect(groupDiscoveries(hueAxes).map((resource) => resource.name)).toEqual([
			'color-x',
			'color-y',
		])
	})

	it('keeps a UPnP mid-name index apart', () => {
		expect(groupDiscoveries(upnpEndpoints)).toHaveLength(2)
	})

	it('does not group the same names across APIs', () => {
		const result = groupDiscoveries([
			makeConfig('cam-0', 'rdk:component:camera', 'a:b:c'),
			makeConfig('cam-1', 'rdk:component:sensor', 'a:b:c'),
		])

		expect(result.map((resource) => resource.name)).toEqual(['cam-0', 'cam-1'])
	})

	it('keeps services with different names and APIs apart', () => {
		expect(groupDiscoveries(fakeServices).map((resource) => resource.name)).toEqual([
			'fake1',
			'fake2',
		])
	})

	it('keeps a lone -0 single, named as is', () => {
		const [resource] = groupDiscoveries([loneIndexed])

		expect(resource?.name).toBe('solo-0')
		expect(resource?.variants).toEqual([loneIndexed])
	})

	it('does not group the same names across models', () => {
		const result = groupDiscoveries([
			makeConfig('cam-0', 'rdk:component:camera', 'a:b:c'),
			makeConfig('cam-1', 'rdk:component:camera', 'a:b:d'),
		])

		expect(result).toHaveLength(2)
	})

	it('does not group indexes that do not count from 0', () => {
		const result = groupDiscoveries([
			makeConfig('cam-1', 'rdk:component:camera', 'a:b:c'),
			makeConfig('cam-2', 'rdk:component:camera', 'a:b:c'),
		])

		expect(result).toHaveLength(2)
	})

	it('does not group indexes with leading zeros', () => {
		const result = groupDiscoveries([
			makeConfig('cam-00', CAMERA, 'a:b:c'),
			makeConfig('cam-01', CAMERA, 'a:b:c'),
		])

		expect(result.map((resource) => resource.name)).toEqual(['cam-00', 'cam-01'])
	})

	it('does not group indexes with a gap', () => {
		const result = groupDiscoveries([
			makeConfig('cam-0', CAMERA, 'a:b:c'),
			makeConfig('cam-2', CAMERA, 'a:b:c'),
		])

		expect(result.map((resource) => resource.name)).toEqual(['cam-0', 'cam-2'])
	})

	it('does not group a duplicate index', () => {
		const result = groupDiscoveries([
			makeConfig('cam-0', CAMERA, 'a:b:c'),
			makeConfig('cam-0', CAMERA, 'a:b:c'),
			makeConfig('cam-1', CAMERA, 'a:b:c'),
		])

		expect(result.map((resource) => resource.name)).toEqual(['cam-0', 'cam-0', 'cam-1'])
	})

	it.each([
		{ stem: 'a dash', names: ['cam-0', 'cam-1'] },
		{ stem: 'an underscore', names: ['cam_0', 'cam_1'] },
		{ stem: 'a dash and url', names: ['cam-url0', 'cam-url1'] },
		{ stem: 'an underscore and url', names: ['cam_url0', 'cam_url1'] },
	])('trims $stem from the stem of a group', (row) => {
		const result = groupDiscoveries(row.names.map((name) => makeConfig(name, CAMERA, 'a:b:c')))

		expect(result.map((resource) => resource.name)).toEqual(['cam'])
	})

	it('keeps all-digit names apart', () => {
		const result = groupDiscoveries([
			makeConfig('0', CAMERA, 'a:b:c'),
			makeConfig('1', CAMERA, 'a:b:c'),
		])

		expect(result.map((resource) => resource.name)).toEqual(['0', '1'])
	})

	it('returns nothing for empty input', () => {
		expect(groupDiscoveries([])).toEqual([])
	})

	it('sorts resources by name', () => {
		const result = groupDiscoveries(
			['gamma', 'alpha', 'beta'].map((name) => makeConfig(name, CAMERA, 'a:b:c'))
		)

		expect(result.map((resource) => resource.name)).toEqual(['alpha', 'beta', 'gamma'])
	})

	it('keeps variants in input order', () => {
		const reversed = webcamModes.toReversed()
		const [resource] = groupDiscoveries(reversed)

		expect(resource?.variants).toEqual(reversed)
	})
})
