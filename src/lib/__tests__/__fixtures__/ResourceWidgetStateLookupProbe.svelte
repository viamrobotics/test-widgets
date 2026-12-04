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
		onState: (state: object) => void
	}

	const { partID, resourceName, onState }: Props = $props()

	const lookup = lookupStateHook(
		() => partID,
		() => resourceName
	)
	const state = $derived(lookup())

	$effect(() => {
		onState(state)
	})
</script>
