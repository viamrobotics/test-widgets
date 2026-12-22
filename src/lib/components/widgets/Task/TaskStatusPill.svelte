<!--
@component
Shows whether the task is idle or running as a badge, with its progress below it, using `getTaskStatus`. The progress draws only while the task reports a fraction. `Task.GetTaskStatus` shows the rest of the reply. It polls every 500 ms. While a `Task.GetTaskStatus` for the same task is mounted, it draws from that widget's reads, and says so when they are paused. It only reads, so it joins no conflict group.
-->
<script lang="ts">
	import { Progress } from '@viamrobotics/prime-ui'
	import { TaskClient, TaskPhase } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ControlSection from '#lib/components/ControlSection.svelte'
	import { MISSING_VALUE } from '#lib/components/missing-value.js'
	import { PERCENT } from '#lib/components/percent.js'
	import { Section, useSectionErrors } from '#lib/components/Section/index.js'
	import { STATUS_POLL_INTERVAL_MS } from '#lib/components/status-poll-interval.js'
	import { formatNumeric } from '#lib/format.js'

	import { taskPhaseLabel } from './task-phase-label'
	import { useTaskState } from './task-state.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		TaskClient,
		() => partID,
		() => resourceName
	)

	const taskState = useTaskState(
		() => partID,
		() => resourceName
	)

	// A mounted GetTaskStatus shares this query. A second timer would keep both moving while it is
	// paused.
	const statusQuery = createResourceQuery(client, 'getTaskStatus', () => ({
		refetchInterval: taskState().statusPollers > 0 ? false : STATUS_POLL_INTERVAL_MS,
	}))

	const sectionErrors = useSectionErrors(() => ({ queries: [statusQuery] }))

	const isPaused = $derived(
		taskState().statusPollers > 0 && taskState().pausedStatusPollers === taskState().statusPollers
	)

	const phase = $derived(statusQuery.data?.phase)
	const phaseText = $derived(phase === undefined ? MISSING_VALUE : taskPhaseLabel(phase))
	const phaseTone = $derived(phase === TaskPhase.RUNNING ? 'badge-success' : 'badge-neutral')

	const progressFraction = $derived(statusQuery.data?.progress?.fraction)
	const progressPercent = $derived(
		progressFraction === undefined ? undefined : progressFraction * PERCENT
	)
</script>

<ControlSection
	title="Status"
	class="grow flex-col gap-3"
	{sectionErrors}
>
	<Section.Body isLoading={sectionErrors.isLoading}>
		<div class="flex flex-col gap-2">
			<div class="flex items-center gap-2">
				<span
					class={['badge', phaseTone]}
					role="status"
				>
					{phaseText}
				</span>
				{#if isPaused}
					<span class="text-subtle-2 text-xs">Updates paused</span>
				{/if}
			</div>
			<!-- The line keeps its height with no progress, so nothing moves when a run starts or ends. -->
			<div class="flex h-4 items-center gap-2">
				{#if progressPercent !== undefined}
					<Progress
						value={progressPercent}
						label="Task progress"
						class="min-w-12 grow"
					/>
					<span
						class="font-roboto-mono text-default w-8 shrink-0 text-right text-xs"
						aria-hidden="true"
					>
						{formatNumeric(progressPercent, 0)}%
					</span>
				{/if}
			</div>
		</div>
	</Section.Body>
</ControlSection>
