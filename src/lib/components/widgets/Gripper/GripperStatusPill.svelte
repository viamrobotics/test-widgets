<script lang="ts">
	import { GripperClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ControlSection from '#lib/components/ControlSection.svelte'
	import {
		createRefetchIntervalStore,
		type RefetchIntervalStore,
	} from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { Section, useSectionErrors } from '#lib/components/Section/index.js'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const UNREAD_PLACEHOLDER = '-'

	const client = createResourceClient(
		GripperClient,
		() => partID,
		() => resourceName
	)

	const movingInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'gripper/isMoving'
	)
	const holdingInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'gripper/isHoldingSomething'
	)

	// One control for both reads. It shows the isMoving rate and writes both methods' shared keys,
	// so Pause here pauses this pill's own reads. A mounted IsMoving or IsHoldingSomething widget
	// reads its own PersistedState and keeps polling. It picks up the paused rate on its next mount.
	const refetchInterval: RefetchIntervalStore = {
		get current() {
			return movingInterval.current
		},
		set current(value) {
			movingInterval.current = value
			holdingInterval.current = value
		},
		get resumeInterval() {
			return movingInterval.resumeInterval
		},
		set resumeInterval(value) {
			movingInterval.resumeInterval = value
			holdingInterval.resumeInterval = value
		},
	}

	const isMovingQuery = createResourceQuery(client, 'isMoving', () => ({
		refetchInterval: refetchInterval.current,
	}))
	const isHoldingQuery = createResourceQuery(client, 'isHoldingSomething', () => ({
		refetchInterval: refetchInterval.current,
	}))

	const sectionErrors = useSectionErrors(() => ({
		queries: [isMovingQuery, isHoldingQuery],
	}))

	const isMoving = $derived(isMovingQuery.data)
	const isHolding = $derived(isHoldingQuery.data)

	const movingText = $derived.by(() => {
		if (isMoving === undefined) return UNREAD_PLACEHOLDER
		return isMoving ? 'Moving' : 'Idle'
	})
	const holdingText = $derived.by(() => {
		if (isHolding === undefined) return UNREAD_PLACEHOLDER
		return isHolding ? 'Holding' : 'Empty'
	})
	const movingTone = $derived(isMoving ? 'badge-success' : 'badge-neutral')
	const holdingTone = $derived(isHolding ? 'badge-success' : 'badge-neutral')
</script>

<ControlSection
	title="Status"
	{sectionErrors}
	class="grow flex-col gap-3"
>
	<Section.Body isLoading={sectionErrors.isLoading}>
		<span
			role="group"
			aria-label="Gripper status"
			class="inline-flex items-center gap-px"
		>
			<span
				role="status"
				class={['badge rounded-r-none', movingTone]}>{movingText}</span
			>
			<span
				role="status"
				class={['badge rounded-l-none', holdingTone]}>{holdingText}</span
			>
		</span>
	</Section.Body>
	<div class="mt-auto">
		<RefetchController
			{refetchInterval}
			queries={[isMovingQuery, isHoldingQuery]}
		/>
	</div>
</ControlSection>
