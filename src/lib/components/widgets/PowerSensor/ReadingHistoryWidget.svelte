<!--
@component
Shows the voltage, current, and power readings together, using `getVoltage`, `getCurrent`, and `getPower`, with a history line beside each. One rate picker with Pause and Refresh polls all three, and a note under the lines says how much time they cover. A new rate starts a new history, and Pause then Resume at the same rate keeps it. It is a read, so it joins no conflict group.
-->
<script lang="ts">
	import { PowerSensorClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ControlSection from '#lib/components/ControlSection.svelte'
	import HistoryLine from '#lib/components/HistoryLine.svelte'
	import { createRefetchIntervalStore } from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { Section, useSectionErrors } from '#lib/components/Section/index.js'

	import CurrentReading from './CurrentReading.svelte'
	import { formatHistorySpan } from './format-history-span'
	import PowerReading from './PowerReading.svelte'
	import { createSampleHistory, HISTORY_SAMPLES } from './sample-history.svelte'
	import VoltageReading from './VoltageReading.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'power-sensor-reading-history'
	)

	const client = createResourceClient(
		PowerSensorClient,
		() => partID,
		() => resourceName
	)

	// The last rate that polled. Pause and Resume to the same rate keep the history.
	let lastPollingRate = refetchInterval.current === false ? undefined : refetchInterval.current

	const voltageQuery = createResourceQuery(client, 'getVoltage', () => ({
		refetchInterval: refetchInterval.current,
	}))

	const currentQuery = createResourceQuery(client, 'getCurrent', () => ({
		refetchInterval: refetchInterval.current,
	}))

	const powerQuery = createResourceQuery(client, 'getPower', () => ({
		refetchInterval: refetchInterval.current,
	}))

	const sectionErrors = useSectionErrors(() => ({
		queries: [voltageQuery, currentQuery, powerQuery],
	}))

	const historyKey = $derived.by(() => {
		const rate = refetchInterval.current
		if (rate !== false) lastPollingRate = rate
		return `${partID}/${resourceName}/${lastPollingRate}`
	})

	const historySpan = $derived(formatHistorySpan(refetchInterval.current))

	const voltageHistory = createSampleHistory(
		() => voltageQuery.dataUpdatedAt,
		() => voltageQuery.data?.[0],
		() => historyKey
	)

	const currentHistory = createSampleHistory(
		() => currentQuery.dataUpdatedAt,
		() => currentQuery.data?.[0],
		() => historyKey
	)

	const powerHistory = createSampleHistory(
		() => powerQuery.dataUpdatedAt,
		() => powerQuery.data,
		() => historyKey
	)
</script>

<div class="@container flex min-w-0 grow flex-col">
	<ControlSection
		title="Reading history"
		class="min-w-0 grow flex-col gap-2"
		{sectionErrors}
	>
		<Section.Body isLoading={sectionErrors.isLoading}>
			<div class="flex w-full min-w-0 grow flex-col gap-2">
				<!--
					One grid for the three rows, so the lines start at one x. The value column is never
					narrower than "12.0400 V DC": 11 characters, the unit's gap, the padding, the border, and 2 px for text rounding.
				-->
				<div
					class="[&>.field-row>:last-child]:font-roboto-mono grid grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-2 [&>.field-row]:contents [&>.field-row>:last-child]:min-w-[calc(11ch+--spacing(6))] [&>.field-row>:last-child]:text-xs"
				>
					<VoltageReading data={voltageQuery.data} />
					<div class="min-w-0">
						<HistoryLine
							samples={voltageHistory.samples}
							capacity={HISTORY_SAMPLES}
						/>
					</div>
					<CurrentReading data={currentQuery.data} />
					<div class="min-w-0">
						<HistoryLine
							samples={currentHistory.samples}
							capacity={HISTORY_SAMPLES}
						/>
					</div>
					<PowerReading data={powerQuery.data} />
					<div class="min-w-0">
						<HistoryLine
							samples={powerHistory.samples}
							capacity={HISTORY_SAMPLES}
						/>
					</div>
				</div>
				<p class="text-subtle-2 m-0 text-xs">{historySpan}</p>
				<div class="mt-auto">
					<RefetchController
						{refetchInterval}
						queries={[voltageQuery, currentQuery, powerQuery]}
					/>
				</div>
			</div>
		</Section.Body>
	</ControlSection>
</div>
