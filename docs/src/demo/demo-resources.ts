import type { DemoResource } from './demo-resource'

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
