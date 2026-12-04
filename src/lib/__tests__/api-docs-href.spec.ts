import { describe, expect, it } from 'vitest'

import { apiDocsHref } from '../api-docs-href'
import { ResourceTriplets } from '../resource-triplet'

describe('apiDocsHref', () => {
	it.each([
		{
			rule: 'component links under components',
			api: ResourceTriplets.Camera,
			method: 'getPointCloud',
			expected: 'https://docs.viam.com/reference/apis/components/camera/#getpointcloud',
		},
		{
			rule: 'service links under services',
			api: ResourceTriplets.Slam,
			method: 'getPosition',
			expected: 'https://docs.viam.com/reference/apis/services/slam/#getposition',
		},
		{
			rule: 'underscore subtype hyphenates',
			api: ResourceTriplets.MovementSensor,
			method: 'getReadings',
			expected: 'https://docs.viam.com/reference/apis/components/movement-sensor/#getreadings',
		},
		{
			rule: 'anchor is the lowercased method',
			api: ResourceTriplets.GenericComponent,
			method: 'doCommand',
			expected: 'https://docs.viam.com/reference/apis/components/generic/#docommand',
		},
	])('$rule: $method -> $expected', ({ api, method, expected }) => {
		expect(apiDocsHref(api, method)).toBe(expected)
	})

	it.each([
		{ api: ResourceTriplets.Camera, method: 'getStatus' },
		{ api: ResourceTriplets.Camera, method: 'getSourceNames' },
	])('returns undefined for no-link method $method', ({ api, method }) => {
		expect(apiDocsHref(api, method)).toBeUndefined()
	})
})
