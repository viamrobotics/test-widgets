<!--
@component
The pins the person adds by name, each with its level and Read, High and Low, its duty cycle, and
its frequency. Names persist per board. Level reads and every write share each pin's conflict group
with SetGpio, SetPwm, and SetPwmFrequency. The status line shows the latest row text.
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
	import BoardNameAddForm from './BoardNameAddForm.svelte'
	import BoardPinEntry from './BoardPinEntry.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const statusReports = createBoardStatusReports()
	const polledQueries = createPolledQueries()
	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'board/getPWM'
	)

	const sectionErrors = useSectionErrors(() => ({}))

	const pins = useBoardNameList(
		() => partID,
		() => resourceName,
		'pins'
	)

	function removePin(name: string) {
		pins.remove(name)
		statusReports.report(name, '', false)
	}
</script>

<ControlSection
	title="Pins"
	class="grow flex-col gap-2"
	{sectionErrors}
>
	<Section.Body>
		<div class="flex w-full min-w-0 flex-col gap-1">
			<BoardNameAddForm
				label="Pin"
				placeholder="11"
				addLabel="Add pin"
				onadd={pins.add}
			/>
			{#each pins.names as name (name)}
				<BoardPinEntry
					{partID}
					{resourceName}
					{name}
					{refetchInterval}
					{polledQueries}
					onremove={() => removePin(name)}
					onstatuschange={(text, isFailure) => statusReports.report(name, text, isFailure)}
				/>
			{/each}
			<StatusLine
				text={statusReports.text}
				isFailure={statusReports.isFailure}
			/>
		</div>
	</Section.Body>
	{#if pins.names.length > 0}
		<div class="mt-auto">
			<RefetchController
				{refetchInterval}
				queries={polledQueries.all}
			/>
		</div>
	{/if}
</ControlSection>
