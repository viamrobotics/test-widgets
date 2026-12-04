<script
	lang="ts"
	module
>
	let created = 0

	export const createdCount = () => created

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
		onState: (state: object) => void
	}

	const { partID, resourceName, mixed = false, onState }: Props = $props()

	const useProbeState = probeStateHook

	untrack(() => {
		if (mixed) {
			onState(Reflect.apply(useProbeState, undefined, [partID, () => resourceName]))
			return
		}
		onState(useProbeState(partID, resourceName))
	})
</script>
