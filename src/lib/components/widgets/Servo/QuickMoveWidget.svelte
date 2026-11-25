<script lang="ts">
	import type { JogDirection } from '#lib/components/jog-move.js'

	import { Select } from '@viamrobotics/prime-controls'
	import { ServoClient } from '@viamrobotics/sdk'
	import {
		createResourceClient,
		createResourceMutation,
		createResourceQuery,
	} from '@viamrobotics/svelte-sdk'
	import ControlSection from '#lib/components/ControlSection.svelte'
	import JogRow from '#lib/components/JogRow.svelte'
	import { Section, useSectionErrors } from '#lib/components/Section/index.js'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { type JogRange, queuedTarget, useJogQueue } from '#lib/components/useJogQueue.svelte.js'
	import { untrack } from 'svelte'

	import { effectiveServoMax, resolveServoRange } from './servo-angle-limits'
	import { recordServoMove, useServoState } from './servo-state.svelte'

	interface Props {
		partID: string
		resourceName: string
		/**
		 * The lowest angle a jog can reach. A host fills it from the servo config's `min_angle_deg`.
		 * Outside 0 to 360, or not below `maxDegrees`, it is ignored. @default 0
		 */
		minDegrees?: number
		/**
		 * The highest angle a jog can reach. A host fills it from the servo config's
		 * `max_angle_deg`. Outside 0 to 360, or not above `minDegrees`, it is ignored. @default 180
		 */
		maxDegrees?: number
	}

	const { partID, resourceName, minDegrees, maxDegrees }: Props = $props()

	const POLL_INTERVAL_MS = 500
	const STEP_OPTIONS_DEGREES = [1, 5, 10, 15] as const
	const DEFAULT_STEP_DEGREES = 5
	const STEP_ITEMS = STEP_OPTIONS_DEGREES.map((step) => ({
		value: String(step),
		label: `${step}°`,
	}))
	const POSITION_ROW = 'position'

	const client = createResourceClient(
		ServoClient,
		() => partID,
		() => resourceName
	)

	const positionQuery = createResourceQuery(client, 'getPosition', {
		refetchInterval: POLL_INTERVAL_MS,
	})
	const moveMutation = createResourceMutation(client, 'move')

	const sectionErrors = useSectionErrors(() => ({
		queries: [positionQuery],
		mutations: [moveMutation],
	}))

	const { motion, limits, commanded, holdCancel } = untrack(() =>
		useServoState(partID, resourceName)
	)

	// An effect, not $derived: the read that finds the servo at its commanded angle clears shared
	// state, so a later change the widgets did not command is jogged from the read position.
	$effect(() => {
		if (commanded.degrees !== undefined && positionQuery.data === commanded.degrees) {
			commanded.degrees = undefined
		}
	})

	let stepDegrees = $state<number>(DEFAULT_STEP_DEGREES)

	const range = $derived(resolveServoRange(minDegrees, maxDegrees))
	const lowest = $derived(range.min)
	const highest = $derived(effectiveServoMax(range, limits.userMaxDegrees))

	// A press before the first read cannot be sent, so the stepper is held back with the reason.
	const WAITING_REASON = 'Waiting for the first position read.'
	const blockedReason = $derived(positionQuery.data === undefined ? WAITING_REASON : undefined)

	const selectStep = (next: string | undefined) => {
		const selected = Number(next)
		const step = STEP_OPTIONS_DEGREES.find((option) => option === selected)
		if (step !== undefined) stepDegrees = step
	}

	const formatDegrees = String

	// A press dropped while the group is busy moved nothing, so it fails.
	const moveTo = async (target: number | undefined) => {
		if (target === undefined) {
			throw new Error('The jog has no target.')
		}
		const outcome = await motion.run(() => moveMutation.mutateAsync([target]))
		if (outcome === undefined) {
			throw new Error('The servo is already moving.')
		}
		recordServoMove(commanded, target, outcome)
		if (outcome !== 'succeeded') {
			throw new Error('The servo did not move.')
		}
	}

	// Clicks, holds, and slider drags add up to one Move, sent once the row goes quiet.
	const queue = useJogQueue<typeof POSITION_ROW>({
		send: (targets, key) => moveTo(targets.get(key)),
	})

	$effect(() => queue.dispose)

	// Stop raises it, from wherever on the page it renders. It drops a target not yet sent.
	$effect(() => holdCancel.subscribe(queue.cancel))

	const entry = $derived(queue.entryFor(POSITION_ROW))

	const statusText = $derived.by(() => {
		if (entry?.status === 'sending') return `Moving to ${queuedTarget(entry)}°`
		return entry?.status === 'failed' ? 'Move failed' : ''
	})

	// A jog starts from the last commanded angle when there is one, since the poll can be older than that Move.
	const rangeNow = (): JogRange | undefined => {
		const start = commanded.degrees ?? positionQuery.data
		return start === undefined ? undefined : { start, min: lowest, max: highest }
	}

	const press = (direction: JogDirection) => {
		const from = rangeNow()
		if (from === undefined) return
		queue.beginHold(POSITION_ROW, direction === 'decrease' ? -stepDegrees : stepDegrees, from)
	}

	// Move takes whole degrees, so a drag snaps to them.
	const seek = (target: number) => {
		const from = rangeNow()
		if (from === undefined) return
		queue.seek(POSITION_ROW, Math.round(target), from)
	}

	const endSeek = () => {
		queue.endSeek(POSITION_ROW)
	}

	const positionMove = $derived(entry && { target: queuedTarget(entry), status: entry.status })
</script>

{#snippet controls()}
	<Section.Body isLoading={sectionErrors.isLoading}>
		<div class="field-grid w-full min-w-0 gap-y-1">
			<JogRow
				label="Position"
				value={positionQuery.data}
				formatValue={formatDegrees}
				unit="°"
				step={stepDegrees}
				min={lowest}
				max={highest}
				isBusy={motion.isBusy || blockedReason !== undefined}
				{blockedReason}
				onPress={press}
				onRelease={queue.endHold}
				move={positionMove}
				onSeek={seek}
				onSeekEnd={endSeek}
			/>
			<Select
				items={STEP_ITEMS}
				bind:value={() => String(stepDegrees), selectStep}
				label="Step"
				class="max-w-20"
			/>
			<StatusLine text={statusText} />
		</div>
	</Section.Body>
{/snippet}

<ControlSection
	title="Quick move"
	{sectionErrors}
	class="grow flex-col gap-2"
>
	{@render controls()}
</ControlSection>
