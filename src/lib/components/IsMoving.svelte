<script lang="ts">
	import type { ResourceTriplet } from '#lib/resource-triplet.js'
	import type { HTMLAttributes } from 'svelte/elements'

	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'

	import ApiSection from './ApiSection.svelte'
	import { MISSING_VALUE } from './missing-value.ts'
	import { type Client, type Resource } from './movable-resource.ts'
	import { STATUS_POLL_INTERVAL_MS } from './status-poll-interval.ts'

	interface Props extends HTMLAttributes<HTMLElement> {
		client: Client
		partID: string
		resourceName: string
		api: ResourceTriplet
	}

	const {
		client: clientClass,
		partID,
		resourceName,
		api,
		children,
		class: className,
	}: Props = $props()

	const client = $derived(
		createResourceClient<Resource>(
			clientClass,
			() => partID,
			() => resourceName
		)
	)

	const query = $derived(
		createResourceQuery(client, 'isMoving', {
			refetchInterval: STATUS_POLL_INTERVAL_MS,
		})
	)

	const isMoving = $derived(query.data)

	const stateText = $derived.by(() => {
		if (isMoving === undefined) return MISSING_VALUE
		return isMoving ? 'Moving' : 'Idle'
	})
</script>

<ApiSection
	class={['grow flex-col gap-2', className]}
	method="IsMoving"
	queries={[query]}
	{api}
>
	<span
		class={['badge w-fit', isMoving ? 'badge-success' : 'badge-neutral']}
		role="status"
	>
		{stateText}
	</span>
	{@render children?.()}
</ApiSection>
