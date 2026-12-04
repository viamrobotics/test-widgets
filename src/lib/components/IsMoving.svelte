<script lang="ts">
	import type * as SDK from '@viamrobotics/sdk'
	import type { ResourceTriplet } from '#lib/resource-triplet.js'
	import type { HTMLAttributes } from 'svelte/elements'

	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import { untrack } from 'svelte'

	import ApiSection from './ApiSection.svelte'
	import { createRefetchIntervalStore } from './refetch-interval-store.svelte.js'
	import RefetchController from './RefetchController.svelte'

	type Client =
		| typeof SDK.ArmClient
		| typeof SDK.BaseClient
		| typeof SDK.GantryClient
		| typeof SDK.GripperClient
		| typeof SDK.MotorClient
		| typeof SDK.ServoClient

	type Resource = SDK.Arm | SDK.Base | SDK.Gantry | SDK.Gripper | SDK.Motor | SDK.Servo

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

	// The resource's name in its API triplet, such as `arm` for `rdk:component:arm`. A widget
	// never changes its `api`, and the store takes its scope once.
	const resource = untrack(() => api.slice(api.lastIndexOf(':') + 1))

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		`${resource}/isMoving`
	)

	const query = $derived(
		createResourceQuery(client, 'isMoving', () => ({ refetchInterval: refetchInterval.current }))
	)

	const MISSING_VALUE = '-'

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
		role="status"
		class={['badge w-fit', isMoving && 'badge-success']}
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
