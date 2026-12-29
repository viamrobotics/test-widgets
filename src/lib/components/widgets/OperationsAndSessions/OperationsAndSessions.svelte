<script lang="ts">
	import { createRobotMutation, createRobotQuery, useRobotClient } from '@viamrobotics/svelte-sdk'
	import { createRefetchIntervalStore } from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { Section, useSectionErrors } from '#lib/components/Section/index.js'
	import StatusLine from '#lib/components/StatusLine.svelte'

	import { createRoundTripTimer } from './create-round-trip-timer.svelte'
	import OperationsTable from './OperationsTable.svelte'
	import RttPill from './RttPill.svelte'
	import SessionsTable from './SessionsTable.svelte'

	interface Props {
		partID: string
	}

	const { partID }: Props = $props()

	// Operations and sessions belong to the machine, so the store is named for the robot client.
	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => 'robot',
		'robot/getOperations'
	)

	const id = $props.id()
	const headingId = `${id}-ops-sessions-heading`

	// Subscribes before the query, so the first fetch after a partID change is already timed.
	const roundTripTimer = createRoundTripTimer(() => partID, 'getOperations')

	const client = useRobotClient(() => partID)

	const sectionErrors = useSectionErrors(() => ({
		queries: [operationsQuery, sessionsQuery],
		mutations: [cancelOperationMutation],
	}))

	// The read count when the last kill failed. The next successful read moves it on, which clears the line.
	let killFailedAtRead = $state<{ readAt: number } | undefined>()

	const operationsQuery = createRobotQuery(client, 'getOperations', () => ({
		refetchInterval: refetchInterval.current,
	}))

	const cancelOperationMutation = createRobotMutation(client, 'cancelOperation')
	const sessionsQuery = createRobotQuery(client, 'getSessions', () => ({
		refetchInterval: refetchInterval.current,
	}))

	const isKillFailureShown = $derived(
		killFailedAtRead !== undefined && killFailedAtRead.readAt === operationsQuery.dataUpdatedAt
	)

	const operations = $derived(operationsQuery.data ?? [])

	const pendingOperationId = $derived(
		cancelOperationMutation.isPending ? cancelOperationMutation.variables?.[0] : undefined
	)

	function cancelOperation(id: string) {
		killFailedAtRead = undefined
		cancelOperationMutation.mutate([id], {
			onError: () => {
				killFailedAtRead = { readAt: operationsQuery.dataUpdatedAt }
			},
		})
	}
</script>

<Section
	aria-labelledby={headingId}
	class="min-w-0 flex-col gap-2"
>
	<!-- px-0.5 holds the error indicator's 2px touch target inside the pane. -->
	<Section.Heading class="flex-wrap px-0.5">
		<span
			id={headingId}
			class="font-mono"
		>
			Operations and sessions
		</span>
		{#snippet aside()}
			<Section.Errors
				label="Operations and sessions"
				errors={sectionErrors.errors}
			/>
			<!-- Holds the longest reading's width from the start, so a round trip never rewraps the row. -->
			<div class="flex min-w-40">
				<RttPill rtt={roundTripTimer.current} />
			</div>
		{/snippet}
	</Section.Heading>

	<Section.Body isLoading={sectionErrors.isLoading}>
		<div class="flex min-w-0 flex-col gap-2">
			<!-- The failure shares the heading's row, so it takes no space while blank. -->
			<div class="flex items-center gap-2">
				<h4 class="text-default text-sm font-semibold">Operations</h4>
				<div class="min-w-0 flex-1">
					<StatusLine
						text={isKillFailureShown ? 'Kill failed' : ''}
						isFailure={isKillFailureShown}
					/>
				</div>
			</div>
			{#if operationsQuery.data}
				<OperationsTable
					{operations}
					{cancelOperation}
					{pendingOperationId}
				/>
			{/if}
		</div>
		<div class="flex min-w-0 flex-col gap-2">
			<h4 class="text-default text-sm font-semibold">Sessions</h4>
			{#if sessionsQuery.data}
				<SessionsTable
					sessions={sessionsQuery.data}
					ourSessionId={client.current?.sessionId}
				/>
			{/if}
		</div>
		<RefetchController
			{refetchInterval}
			queries={[operationsQuery, sessionsQuery]}
		/>
	</Section.Body>
</Section>
