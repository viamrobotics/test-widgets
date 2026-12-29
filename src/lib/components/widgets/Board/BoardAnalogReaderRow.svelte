<!--
@component
The analog readers the person adds by name, each with its polled value on a range track from the
reader's minimum to maximum. Reads only. Names persist per board. The status line shows the latest
row text.
-->
<script lang="ts">
	import ControlSection from '#lib/components/ControlSection.svelte'
	import { createRefetchIntervalStore } from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { Section, useSectionErrors } from '#lib/components/Section/index.js'
	import StatusLine from '#lib/components/StatusLine.svelte'

	import { useBoardNameList } from './board-name-list.svelte'
	import { createPolledQueries } from './board-polled-queries'
	import { createBoardStatusReports } from './board-status-reports.svelte'
	import BoardAnalogReaderEntry from './BoardAnalogReaderEntry.svelte'
	import BoardNameAddForm from './BoardNameAddForm.svelte'

	interface Props {
		partID: string
		resourceName: string
		/** Seeds the analog reader list when nothing is stored for this board. */
		analogReaders?: string[]
	}

	const { partID, resourceName, analogReaders = [] }: Props = $props()

	const statusReports = createBoardStatusReports()
	const polledQueries = createPolledQueries()
	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'board/readAnalogReader'
	)

	const sectionErrors = useSectionErrors(() => ({}))

	const readers = useBoardNameList(
		() => partID,
		() => resourceName,
		'analog-readers',
		() => analogReaders
	)

	function removeReader(name: string) {
		readers.remove(name)
		statusReports.report(name, '', false)
	}
</script>

<ControlSection
	title="Analog readers"
	class="grow flex-col gap-2"
	{sectionErrors}
>
	<Section.Body>
		<div class="flex w-full min-w-0 flex-col gap-1">
			<BoardNameAddForm
				label="Reader"
				placeholder="a1"
				addLabel="Add reader"
				onadd={readers.add}
			/>
			{#each readers.names as name (name)}
				<BoardAnalogReaderEntry
					{partID}
					{resourceName}
					{name}
					{refetchInterval}
					{polledQueries}
					onremove={() => removeReader(name)}
					onstatuschange={(text, isFailure) => statusReports.report(name, text, isFailure)}
				/>
			{/each}
			<StatusLine
				text={statusReports.text}
				isFailure={statusReports.isFailure}
			/>
		</div>
	</Section.Body>
	{#if readers.names.length > 0}
		<div class="mt-auto">
			<RefetchController
				{refetchInterval}
				queries={polledQueries.all}
			/>
		</div>
	{/if}
</ControlSection>
