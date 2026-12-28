<!--
@component
Reads `queries` again on a press, for a section that reads once instead of polling. It sits in the
section's `actions`. A failed read shows in the section's error indicator. It is held back while the
machine is not connected. Its tooltip shows the reason then, and `label` otherwise.

```svelte
<RefreshButton label="Refresh properties" queries={[propertiesQuery]} />
```
-->
<script lang="ts">
	import type { QueryObserverResult } from '@tanstack/svelte-query'

	import { mdiCheck, mdiRefresh } from '@mdi/js'
	import { Icon } from '@viamrobotics/prime-ui'

	import HeldBack from './HeldBack.svelte'
	import { useManualRefetch } from './manual-refetch.svelte.ts'

	interface Props {
		/** Names what it reads, such as "Refresh properties". */
		label: string
		queries: QueryObserverResult[]
	}

	const { label, queries }: Props = $props()

	const manualRefetch = useManualRefetch(() => queries)

	const heldBackReason = $derived(
		queries.every((query) => query.isEnabled) ? undefined : 'The machine is not connected.'
	)

	function refresh() {
		if (heldBackReason !== undefined) return
		void manualRefetch.refetch()
	}
</script>

<HeldBack
	reason={heldBackReason}
	{label}
>
	{#snippet children(heldBack)}
		<button
			aria-label={label}
			class="icon-button size-6"
			type="button"
			{...heldBack}
			onclick={refresh}
		>
			<Icon
				icon={manualRefetch.status === 'success' ? mdiCheck : mdiRefresh}
				size="sm"
			/>
		</button>
	{/snippet}
</HeldBack>
<span
	class="sr-only"
	role="status"
>
	{manualRefetch.announcement}
</span>
