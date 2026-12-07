import type { DiscoveredResource } from '../../group-discoveries'

/** Builds a discovered resource named `x` that holds `variants`. */
export function resourceOf(...variants: DiscoveredResource['variants']): DiscoveredResource {
	return {
		name: 'x',
		api: 'a',
		model: 'm',
		variants,
	}
}
