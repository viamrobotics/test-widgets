<script lang="ts">
	import { untrack } from 'svelte'

	import type { SectionScope } from './section-scope-context.svelte'

	import { useSectionLoadingSlot } from './section-loading-slot.svelte'

	interface Props {
		/** The host scope whose `Section.Loading` draws the bar. */
		hostScope: SectionScope
	}

	const { hostScope }: Props = $props()

	const loadingSlot = useSectionLoadingSlot()

	$effect(() => loadingSlot?.addHeading())

	$effect(() => {
		// Registering writes the scope's contributors, so it must not subscribe this effect to them.
		return untrack(() => hostScope.register(() => ({ isLoading: loadingSlot?.isLoading })))
	})
</script>

<!-- Draws nothing. Stands in for the heading when a host's header replaces it, and passes the first load up. -->
