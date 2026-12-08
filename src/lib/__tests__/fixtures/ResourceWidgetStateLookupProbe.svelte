<script
	lang="ts"
	module
>
	const lookupStateHook = defineResourceState('Lookup', () => ({}))
</script>

<script lang="ts">
	import { defineResourceState } from '#lib/resource-widget-state.js'

	interface Props {
		partID: string
		resourceName: string
		onstate: (state: object) => void
	}

	const { partID, resourceName, onstate }: Props = $props()

	const lookup = lookupStateHook(
		() => partID,
		() => resourceName
	)

	const state = $derived(lookup())

	$effect(() => {
		onstate(state)
	})
</script>
