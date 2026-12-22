<!--
@component
Shows whether the task is idle or running, when the run started, its progress, and the outcome of its last run, using `getTaskStatus`. It is a read, so it joins no conflict group. It polls, with Pause and Refresh to control the rate. While it is mounted, `Task.Status` draws from its reads and says so when they are paused. It takes no config props.
-->
<script lang="ts">
	import { Progress } from '@viamrobotics/prime-ui'
	import { TaskClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { formatTimestampClock } from '#lib/components/format-timestamp-clock.js'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import {
		createRefetchIntervalStore,
		RefetchIntervals,
	} from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import { taskPhaseLabel } from './task-phase-label'
	import { useStatusPollOwnership, useTaskState } from './task-state.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'task/getTaskStatus'
	)

	const client = createResourceClient(
		TaskClient,
		() => partID,
		() => resourceName
	)

	const statusQuery = createResourceQuery(client, 'getTaskStatus', () => ({
		refetchInterval: refetchInterval.current,
	}))

	useStatusPollOwnership(
		useTaskState(
			() => partID,
			() => resourceName
		),
		() => refetchInterval.current === RefetchIntervals.MANUAL
	)

	const status = $derived(statusQuery.data)

	const phaseText = $derived(status === undefined ? undefined : taskPhaseLabel(status.phase))

	const startedAtText = $derived(formatTimestampClock(status?.startedAt))

	const progressMessage = $derived(
		status?.progress?.message === '' ? undefined : status?.progress?.message
	)

	const progressFraction = $derived(status?.progress?.fraction)

	const lastOutcome = $derived(
		status?.lastResult?.outcome === '' ? undefined : status?.lastResult?.outcome
	)
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="GetTaskStatus"
	api={ResourceTriplets.Task}
	queries={[statusQuery]}
>
	<div class="field-grid gap-y-1">
		<ReadoutRow
			label="Phase"
			value={phaseText}
		/>
		<ReadoutRow
			label="Started"
			value={startedAtText}
		/>
		<ReadoutRow
			label="Progress"
			value={progressMessage}
		/>
		<ReadoutRow
			label="Last outcome"
			value={lastOutcome}
		/>
	</div>
	{#if progressFraction !== undefined}
		<Progress
			value={progressFraction}
			max={1}
			label="Task progress"
		/>
	{/if}
	<div class="mt-auto">
		<RefetchController
			{refetchInterval}
			queries={[statusQuery]}
		/>
	</div>
</ApiSection>
