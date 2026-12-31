<!--
@component
Moves the gripper to an opening from 0% closed to 100% open, stepped while a direction button is held or chosen on a slider, using `setPercentOpen` with 0.0 for closed and 1.0 for open, sent once the row goes quiet. It shows the live opening from `getPercentOpen`, read every 500 ms, and holds the row back while the last read failed. It reads `getProperties` once on mount and renders nothing until the gripper reports percent open support, so a gripper without it, or a viam-server too old to answer, shows only Open, Grab, and Stop. It joins the `motion` conflict group with Open, Grab, GoToInputs, and SetPercentOpen, so while one of their calls, or its own, is in flight the row is held back and a press is dropped, never queued. A `Gripper.Stop` anywhere on the page drops a target not yet sent.
-->
<script
	module
	lang="ts"
>
	const POLL_INTERVAL_MS = 500
	const STEP_PERCENT = 5
	const PERCENT_ROW = 'percent'

	// A press before the first read cannot be sent, so the row is held back with the reason.
	const WAITING_REASON = 'Waiting for the first percent open read.'

	// A failed read keeps its last value, and a step would count from that old opening.
	const READ_FAILED_REASON = "Can't read how far the gripper is open."
</script>

<script lang="ts">
	import type { JogDirection } from '#lib/components/jog-move.js'

	import { GripperClient } from '@viamrobotics/sdk'
	import {
		createResourceClient,
		createResourceMutation,
		createResourceQuery,
	} from '@viamrobotics/svelte-sdk'
	import ControlSection from '#lib/components/ControlSection.svelte'
	import { JogDroppedError } from '#lib/components/jog-dropped-error.js'
	import JogRow from '#lib/components/JogRow.svelte'
	import { PERCENT } from '#lib/components/percent.js'
	import { Section, useSectionErrors } from '#lib/components/Section/index.js'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import {
		jogMoveOf,
		type JogRange,
		queuedTarget,
		useJogQueue,
	} from '#lib/components/useJogQueue.svelte.js'
	import { formatNumeric } from '#lib/format.js'
	import { untrack } from 'svelte'

	import { useGripperState } from './gripper-state'
	import { readPercentOpenSupport } from './percent-open-support'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		GripperClient,
		() => partID,
		() => resourceName
	)

	const propertiesQuery = createResourceQuery(client, 'getProperties', { refetchInterval: false })
	const support = $derived(readPercentOpenSupport(propertiesQuery))
	const isSupported = $derived(support === 'supported')

	const percentOpenQuery = createResourceQuery(client, 'getPercentOpen', () => ({
		enabled: isSupported,
		refetchInterval: POLL_INTERVAL_MS,
	}))

	const setPercentOpenMutation = createResourceMutation(client, 'setPercentOpen')

	const { motion, holdCancel } = untrack(() => useGripperState(partID, resourceName))

	const sectionErrors = useSectionErrors(() => ({
		queries: [percentOpenQuery],
		mutations: [setPercentOpenMutation],
	}))

	// Steps and slider drags add up to one SetPercentOpen, sent once the row goes quiet.
	const queue = useJogQueue<typeof PERCENT_ROW>({
		send: (targets, key) => moveTo(targets.get(key)),
	})

	const formatPercent = (percent: number) => formatNumeric(percent, 0)

	const livePercent = $derived(
		percentOpenQuery.data === undefined ? undefined : percentOpenQuery.data * PERCENT
	)

	const blockedReason = $derived.by(() => {
		if (livePercent === undefined) return WAITING_REASON
		if (percentOpenQuery.isError) return READ_FAILED_REASON
		return undefined
	})

	const entry = $derived(queue.entryFor(PERCENT_ROW))

	const statusText = $derived.by(() => {
		if (entry?.status === 'sending') return `Moving to ${queuedTarget(entry)}%`
		return entry?.status === 'failed' ? 'Set percent open failed' : ''
	})

	const percentMove = $derived(entry && jogMoveOf(entry))

	async function moveTo(target: number | undefined) {
		if (target === undefined) {
			throw new Error('The jog has no target.')
		}

		// A jog waits in its queue before it is sent, so the read can fail after the press.
		if (percentOpenQuery.isError) throw new Error(READ_FAILED_REASON)

		const outcome = await motion.run(() => setPercentOpenMutation.mutateAsync([target / PERCENT]))
		if (outcome === undefined) throw new JogDroppedError('gripper')

		if (outcome !== 'succeeded') {
			throw new Error('The gripper did not move.')
		}
	}

	function rangeNow(): JogRange | undefined {
		return livePercent === undefined ? undefined : { start: livePercent, min: 0, max: PERCENT }
	}

	function press(direction: JogDirection) {
		const from = rangeNow()
		if (from === undefined || blockedReason !== undefined) return
		queue.beginHold(PERCENT_ROW, direction === 'decrease' ? -STEP_PERCENT : STEP_PERCENT, from)
	}

	// The readout shows whole percents, so a drag snaps to them.
	function seek(target: number) {
		const from = rangeNow()
		if (from === undefined || blockedReason !== undefined) return
		queue.seek(PERCENT_ROW, Math.round(target), from)
	}

	function endSeek() {
		queue.endSeek(PERCENT_ROW)
	}

	$effect(() => queue.dispose)

	// Stop raises it, from wherever on the page it renders. It drops a target not yet sent.
	$effect(() => holdCancel.subscribe(queue.cancel))
</script>

{#snippet controls()}
	<Section.Body isLoading={sectionErrors.isLoading}>
		<div class="field-grid w-full min-w-0 gap-y-2">
			<JogRow
				label="Percent open"
				formatValue={formatPercent}
				unit="%"
				step={STEP_PERCENT}
				min={0}
				max={PERCENT}
				value={livePercent}
				isBusy={motion.isBusy || blockedReason !== undefined}
				{blockedReason}
				move={percentMove}
				notice={entry?.notice}
				onpress={press}
				onrelease={queue.endHold}
				onseek={seek}
				onseekend={endSeek}
			/>
			<StatusLine
				text={statusText}
				isFailure={entry?.status === 'failed'}
			/>
		</div>
	</Section.Body>
{/snippet}

{#if isSupported}
	<ControlSection
		title="Percent open"
		class="grow flex-col gap-2"
		{sectionErrors}
	>
		{@render controls()}
	</ControlSection>
{/if}
