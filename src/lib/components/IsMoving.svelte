<script lang="ts">
	import type { ResourceTriplet } from '#lib/resource-triplet.js'
	import type { HTMLAttributes } from 'svelte/elements'

	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import { untrack } from 'svelte'

	import ApiSection from './ApiSection.svelte'
	import { MISSING_VALUE } from './missing-value.ts'
	import { type Client, type Resource } from './movable-resource.ts'
	import { createRefetchIntervalStore } from './refetch-interval-store.svelte.js'
	import RefetchController from './RefetchController.svelte'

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

	// The resource's name in its API triplet, such as `arm` for `rdk:component:arm`. A widget
	// never changes its `api`, and the store takes its scope once.
	const resource = untrack(() => api.slice(api.lastIndexOf(':') + 1))

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		`${resource}/isMoving`
	)

	const client = $derived(
		createResourceClient<Resource>(
			clientClass,
			() => partID,
			() => resourceName
		)
	)

	const query = $derived(
		createResourceQuery(client, 'isMoving', () => ({ refetchInterval: refetchInterval.current }))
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
		class={['badge w-fit', isMoving && 'badge-success']}
		role="status"
	>
		{stateText}
	</span>
	{@render children?.()}
	<div class="mt-auto">
		<RefetchController
			{refetchInterval}
			queries={[query]}
		/>
	</div>
</ApiSection>
