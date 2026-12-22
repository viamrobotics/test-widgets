<script lang="ts">
	import { createQuery, type QueryClient } from '@tanstack/svelte-query'
	import { untrack } from 'svelte'

	import { useRetryUntilRead } from '../../retry-until-read.svelte'

	interface Props {
		queryClient: QueryClient
		read: () => Promise<string>
	}

	const { queryClient, read }: Props = $props()

	const query = createQuery(
		() => ({ queryKey: ['read-once'], queryFn: read, retry: false }),
		untrack(() => () => queryClient)
	)

	useRetryUntilRead(query)
</script>

<p>{query.data ?? query.status}</p>
<button
	type="button"
	onclick={() => query.refetch()}
>
	Refresh
</button>
