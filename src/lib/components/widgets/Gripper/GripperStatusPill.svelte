<!--
@component
Shows whether the gripper is moving and whether it holds something as one two-part pill, using `isMoving` and `isHoldingSomething`. It only reads, so it joins no conflict group. Both reads poll every 500 ms.
-->
<script lang="ts">
	import { GripperClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ControlSection from '#lib/components/ControlSection.svelte'
	import { MISSING_VALUE } from '#lib/components/missing-value.js'
	import { Section, useSectionErrors } from '#lib/components/Section/index.js'
	import { STATUS_POLL_INTERVAL_MS } from '#lib/components/status-poll-interval.js'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		GripperClient,
		() => partID,
		() => resourceName
	)

	const isMovingQuery = createResourceQuery(client, 'isMoving', {
		refetchInterval: STATUS_POLL_INTERVAL_MS,
	})

	const isHoldingQuery = createResourceQuery(client, 'isHoldingSomething', {
		refetchInterval: STATUS_POLL_INTERVAL_MS,
	})

	const sectionErrors = useSectionErrors(() => ({
		queries: [isMovingQuery, isHoldingQuery],
	}))

	const isMoving = $derived(isMovingQuery.data)
	const isHolding = $derived(isHoldingQuery.data)

	const movingText = $derived.by(() => {
		if (isMoving === undefined) return MISSING_VALUE
		return isMoving ? 'Moving' : 'Idle'
	})

	const holdingText = $derived.by(() => {
		if (isHolding === undefined) return MISSING_VALUE
		return isHolding ? 'Holding' : 'Empty'
	})

	const movingTone = $derived(isMoving ? 'badge-success' : 'badge-neutral')
	const holdingTone = $derived(isHolding ? 'badge-success' : 'badge-neutral')
</script>

<ControlSection
	title="Status"
	class="grow flex-col gap-3"
	{sectionErrors}
>
	<Section.Body isLoading={sectionErrors.isLoading}>
		<span
			aria-label="Gripper status"
			class="inline-flex items-center gap-px"
			role="group"
		>
			<span
				class={['badge rounded-r-none', movingTone]}
				role="status"
			>
				{movingText}
			</span>
			<span
				class={['badge rounded-l-none', holdingTone]}
				role="status"
			>
				{holdingText}
			</span>
		</span>
	</Section.Body>
</ControlSection>
