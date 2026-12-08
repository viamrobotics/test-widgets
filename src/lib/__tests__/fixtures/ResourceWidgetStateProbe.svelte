<script
	lang="ts"
	module
>
	let created = 0

	export function createdCount() {
		return created
	}

	const probeStateHook = defineResourceState('Probe', () => {
		created += 1
		return {}
	})
</script>

<script lang="ts">
	import { defineResourceState } from '#lib/resource-widget-state.js'
	import { untrack } from 'svelte'

	interface Props {
		partID: string
		resourceName: string
		mixed?: boolean
		onstate: (state: object) => void
	}

	const { partID, resourceName, mixed = false, onstate }: Props = $props()

	const useProbeState = probeStateHook

	untrack(() => {
		if (mixed) {
			onstate(Reflect.apply(useProbeState, undefined, [partID, () => resourceName]))
			return
		}

		onstate(useProbeState(partID, resourceName))
	})
</script>
