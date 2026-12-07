import {
	resourceStatus,
	stageResourceStatuses,
} from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'

/** Stages one camera resource status per name. */
export function stageCameras(names: string[]) {
	stageResourceStatuses(names.map((name) => resourceStatus({ name, subtype: 'camera' })))
}
