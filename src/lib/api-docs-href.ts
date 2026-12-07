import type { ResourceTriplet } from '#lib/resource-triplet.js'

const noLinkMethods = new Set(['getStatus', 'getSourceNames'])

/**
 * Returns the docs URL for a given resource API + method, or undefined
 * when the method has no dedicated anchor (e.g. GetStatus, GetSourceNames).
 *
 * @param method - camelCase method name, e.g. "getPosition"
 */
export function apiDocsHref(api: ResourceTriplet, method: string): string | undefined {
	if (noLinkMethods.has(method)) return undefined

	const isService = api.includes(':service:')
	// RDK API strings use underscores (movement_sensor), and docs URLs use hyphens (movement-sensor).
	const subtype = api.split(':').at(-1)!.replaceAll('_', '-')
	const kind = isService ? 'services' : 'components'

	return `https://docs.viam.com/reference/apis/${kind}/${subtype}/#${method.toLowerCase()}`
}
