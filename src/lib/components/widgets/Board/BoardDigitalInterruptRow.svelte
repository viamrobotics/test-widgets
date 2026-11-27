<!--
@component
The digital interrupts the person adds by name, each with its polled count. Reads only. Names
persist per board. The status line shows the latest row text.
-->
<script lang="ts">
	import ControlSection from '#lib/components/ControlSection.svelte'
	import { createRefetchIntervalStore } from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { Section, useSectionErrors } from '#lib/components/Section/index.js'
	import StatusLine from '#lib/components/StatusLine.svelte'

	import { useBoardNameList } from './board-name-list.svelte'
	import { createPolledQueries } from './board-polled-queries.svelte'
	import { createBoardStatusReports } from './board-status-reports.svelte'
	import BoardDigitalInterruptEntry from './BoardDigitalInterruptEntry.svelte'
	import BoardNameAddForm from './BoardNameAddForm.svelte'

	interface Props {
		partID: string
		resourceName: string
		/** Seeds the digital interrupt list when nothing is stored for this board. */
		digitalInterrupts?: string[]
	}

	const { partID, resourceName, digitalInterrupts = [] }: Props = $props()

	const sectionErrors = useSectionErrors(() => ({}))

	const interrupts = useBoardNameList(
		() => partID,
		() => resourceName,
		'digital-interrupts',
		() => digitalInterrupts
	)
	const statusReports = createBoardStatusReports()
	const polledQueries = createPolledQueries()
	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'board/getDigitalInterruptValue'
	)

	const removeInterrupt = (name: string) => {
		interrupts.remove(name)
		statusReports.report(name, '')
	}
</script>

<ControlSection
	title="Digital interrupt"
	{sectionErrors}
	class="grow flex-col gap-3"
>
	<Section.Body>
		<div class="flex w-full min-w-0 flex-col gap-1">
			<BoardNameAddForm
				label="Interrupt"
				placeholder="d1"
				addLabel="Add interrupt"
				onAdd={interrupts.add}
			/>
			{#each interrupts.names as name (name)}
				<BoardDigitalInterruptEntry
					{partID}
					{resourceName}
					{name}
					{refetchInterval}
					{polledQueries}
					onRemove={() => removeInterrupt(name)}
					onStatusChange={(text) => statusReports.report(name, text)}
				/>
			{/each}
			<StatusLine text={statusReports.text} />
		</div>
	</Section.Body>
	{#if interrupts.names.length > 0}
		<div class="mt-auto">
			<RefetchController
				{refetchInterval}
				queries={polledQueries.all}
			/>
		</div>
	{/if}
</ControlSection>
