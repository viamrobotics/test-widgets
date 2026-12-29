import type { DemoResource } from './demo-resource'

import { demoResourceName } from './demo-identity'

const RESOURCE_MODULES = import.meta.glob<DemoResource>('./resources/*.ts', {
	eager: true,
	import: 'demoResource',
})

const RESOURCE_FILE_EXTENSION = '.ts'

/** The API a resource file answers: its file name without the directory or extension. */
function resourceFileApi(path: string): string {
	return path.slice(path.lastIndexOf('/') + 1, -RESOURCE_FILE_EXTENSION.length)
}

/**
 * Every demo resource, keyed by API. Each comes from its own file under `./resources/`, so adding
 * an API never edits a shared table.
 */
export const DEMO_RESOURCES: ReadonlyMap<string, DemoResource> = new Map(
	Object.entries(RESOURCE_MODULES).map(([path, resource]) => [resourceFileApi(path), resource])
)

/**
 * The name the API's demo resource answers to: the one its file sets, or `<api>-1`.
 *
 * @param api The API's file name under `docs/src/demo/resources/`, such as `motor`.
 */
export function servedResourceName(api: string): string {
	return DEMO_RESOURCES.get(api)?.name ?? demoResourceName(api)
}
