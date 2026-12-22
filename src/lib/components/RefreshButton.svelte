<!--
@component
Reads `queries` again on a press, for a section that reads once instead of polling. It sits in the
section's `actions`. A failed read shows in the section's error indicator.

```svelte
<RefreshButton label="Refresh properties" queries={[propertiesQuery]} />
```
-->
<script lang="ts">
	import type { QueryObserverResult } from '@tanstack/svelte-query'

	import { mdiCheck, mdiRefresh } from '@mdi/js'
	import { Icon } from '@viamrobotics/prime-ui'

	import { useManualRefetch } from './manual-refetch.svelte.ts'

	interface Props {
		/** Names what it reads, such as "Refresh properties". */
		label: string
		queries: QueryObserverResult[]
	}

	const { label, queries }: Props = $props()

	const manualRefetch = useManualRefetch(() => queries)
</script>

<button
	aria-label={label}
	class="icon-button size-6"
	type="button"
	onclick={manualRefetch.refetch}
>
	<Icon
		icon={manualRefetch.status === 'success' ? mdiCheck : mdiRefresh}
		size="sm"
	/>
</button>
<span
	class="sr-only"
	role="status"
>
	{manualRefetch.announcement}
</span>
