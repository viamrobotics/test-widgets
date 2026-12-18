<!--
@component
Shows where the state machine is, using `getState`: the current state path, its status, the sequence number, the job, when the state was entered, the running task's progress, and the context as JSON. It is a read, so it joins no conflict group. It polls, with Pause and Refresh to control the rate. It takes no config props.
-->
<script lang="ts">
	import { CodeSnippet, Progress } from '@viamrobotics/prime-ui'
	import { StateMachineClient, Struct } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import CopyButton from '#lib/components/CopyButton.svelte'
	import { formatTimestampClock } from '#lib/components/format-timestamp-clock.js'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { createRefetchIntervalStore } from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import { formatStatePath } from './format-state-path'
	import { stateMachineStatusLabel } from './state-machine-status-label'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'state_machine/getState'
	)

	const client = createResourceClient(
		StateMachineClient,
		() => partID,
		() => resourceName
	)

	const stateQuery = createResourceQuery(client, 'getState', () => ({
		refetchInterval: refetchInterval.current,
	}))

	const state = $derived(stateQuery.data)

	const pathText = $derived(state === undefined ? undefined : formatStatePath(state.path))
	const statusText = $derived(
		state === undefined ? undefined : stateMachineStatusLabel(state.status)
	)
	const seqText = $derived(state?.seq.toString())
	const jobText = $derived(state?.jobId === '' ? undefined : state?.jobId)
	const enteredAtText = $derived(formatTimestampClock(state?.enteredAt))
	const progressMessage = $derived(
		state?.taskProgress?.message === '' ? undefined : state?.taskProgress?.message
	)
	const progressFraction = $derived(state?.taskProgress?.fraction)

	const contextJson = $derived.by(() => {
		if (state?.context === undefined) return undefined
		const json = new Struct(state.context).toJson()
		if (typeof json !== 'object' || json === null || Object.keys(json).length === 0)
			return undefined
		return JSON.stringify(json, null, 2)
	})
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="GetState"
	api={ResourceTriplets.StateMachine}
	queries={[stateQuery]}
>
	<div class="field-grid gap-y-1">
		<ReadoutRow
			label="State"
			value={pathText}
		/>
		<ReadoutRow
			label="Status"
			value={statusText}
		/>
		<ReadoutRow
			label="Seq"
			value={seqText}
		/>
		<ReadoutRow
			label="Job"
			value={jobText}
		/>
		<ReadoutRow
			label="Entered"
			value={enteredAtText}
		/>
		<ReadoutRow
			label="Task progress"
			value={progressMessage}
		/>
	</div>
	{#if progressFraction !== undefined}
		<Progress
			value={progressFraction}
			max={1}
			label="Task progress"
		/>
	{/if}
	{#if contextJson !== undefined}
		<div class="flex min-w-0 flex-col gap-1">
			<div class="flex items-center justify-between gap-2">
				<span class="text-default text-xs font-medium">Context</span>
				<CopyButton
					data={contextJson}
					ariaLabel="Copy context JSON"
				/>
			</div>
			<CodeSnippet
				class="min-w-0"
				language="json"
				code={contextJson}
			/>
		</div>
	{/if}
	<div class="mt-auto">
		<RefetchController
			{refetchInterval}
			queries={[stateQuery]}
		/>
	</div>
</ApiSection>
