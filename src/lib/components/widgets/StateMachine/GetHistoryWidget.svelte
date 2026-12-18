<!--
@component
Lists the transitions of the machine's recent jobs, newest first, using `getHistory`: for each transition its sequence number, trigger, the state it left and the state it entered, and the task outcome that caused it. It is a read, so it joins no conflict group. It polls, with Pause and Refresh to control the rate. It takes no config props.
-->
<script
	module
	lang="ts"
>
	const HISTORY_LIMIT = 5
</script>

<script lang="ts">
	import { Folder } from '@viamrobotics/prime-controls'
	import { StateMachineClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { formatTimestampClock } from '#lib/components/format-timestamp-clock.js'
	import { MISSING_VALUE } from '#lib/components/missing-value.js'
	import {
		createRefetchIntervalStore,
		RefetchIntervals,
	} from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import { formatStatePath } from './format-state-path'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'state_machine/getHistory',
		RefetchIntervals.FIVE_SEC
	)

	const client = createResourceClient(
		StateMachineClient,
		() => partID,
		() => resourceName
	)

	const historyQuery = createResourceQuery(
		client,
		'getHistory',
		[{ limit: HISTORY_LIMIT }],
		() => ({
			refetchInterval: refetchInterval.current,
		})
	)

	const jobs = $derived((historyQuery.data ?? []).toReversed())

	function jobTitle(job: (typeof jobs)[number]) {
		const startedAt = formatTimestampClock(job.startedAt)
		return startedAt === undefined ? job.jobId : `${job.jobId} at ${startedAt}`
	}
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="GetHistory"
	api={ResourceTriplets.StateMachine}
	queries={[historyQuery]}
>
	{#if historyQuery.data !== undefined && jobs.length === 0}
		<p class="text-subtle-2 text-xs">No jobs yet</p>
	{/if}
	{#if jobs.length > 0}
		<div class="flex min-w-0 flex-col gap-2">
			{#each jobs as job, index (job.jobId)}
				<Folder
					title={jobTitle(job)}
					open={index === 0}
				>
					{#if job.transitions.length === 0}
						<p class="text-subtle-2 text-xs">No transitions</p>
					{:else}
						<ol
							class="font-roboto-mono flex flex-col gap-1 text-xs"
							aria-label="Transitions of job {job.jobId}"
						>
							{#each job.transitions.toReversed() as transition (transition.seq)}
								<li class="flex min-w-0 flex-wrap items-baseline gap-x-2">
									<span class="text-subtle-2 shrink-0">{transition.seq.toString()}</span>
									<span class="text-default shrink-0">{transition.trigger || MISSING_VALUE}</span>
									<span class="text-subtle-1 min-w-0 wrap-anywhere">
										{formatStatePath(transition.fromPath) ?? MISSING_VALUE} to {formatStatePath(
											transition.toPath
										) ?? MISSING_VALUE}
									</span>
									{#if transition.taskResult !== undefined}
										<span class="badge badge-neutral shrink-0">
											{transition.taskResult.outcome}
										</span>
									{/if}
								</li>
							{/each}
						</ol>
					{/if}
				</Folder>
			{/each}
		</div>
	{/if}
	<div class="mt-auto">
		<RefetchController
			{refetchInterval}
			queries={[historyQuery]}
		/>
	</div>
</ApiSection>
