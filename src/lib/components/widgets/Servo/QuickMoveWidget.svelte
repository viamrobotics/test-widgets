<!--
@component
Steps the servo by a chosen angle for as long as a direction button is held, or seeks along a slider, and sends the result with `move` once the row goes quiet. It reads `getPosition` to start from, and starts from the last commanded angle when there is one, since the polled position can be older than that move. It joins the `motion` conflict group, so a press while another move is in flight is dropped, never queued. A `Servo.Stop` anywhere on the page drops a target not yet sent. `minDegrees` and `maxDegrees` take the servo config's `min_angle_deg` and `max_angle_deg`. Without `maxDegrees`, the Max the user set in `Servo.MoveTo` caps the steps. It holds the stepper back until the first position read arrives, and while the last read failed.
-->
<script
	module
	lang="ts"
>
	const STEP_OPTIONS_DEGREES = [1, 5, 10, 15] as const
	const DEFAULT_STEP_DEGREES = 5
	const STEP_ITEMS = STEP_OPTIONS_DEGREES.map((step) => ({
		value: String(step),
		label: `${step}°`,
	}))

	const POSITION_ROW = 'position'

	// A press before the first read cannot be sent, so the stepper is held back with the reason.
	const WAITING_REASON = 'Waiting for the first position read.'

	// A failed read keeps its last value, and a step would count from that old angle.
	const READ_FAILED_REASON = "Can't read the servo's position."
</script>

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
	import { JogDroppedError } from '#lib/components/jog-dropped-error.js'
	import JogRow from '#lib/components/JogRow.svelte'
	import { Section, useSectionErrors } from '#lib/components/Section/index.js'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import {
		jogMoveOf,
		type JogRange,
		queuedTarget,
		useJogQueue,
	} from '#lib/components/useJogQueue.svelte.js'
	import { untrack } from 'svelte'

	import { effectiveServoMax, resolveServoRange } from './servo-angle-limits'
	import { POLL_INTERVAL_MS } from './servo-position-poll'
	import { recordServoMove, useServoState } from './servo-state.svelte'

	interface Props {
		partID: string
		resourceName: string
		/**
		 * The lowest angle a jog can reach. A host fills it from the servo config's `min_angle_deg`.
		 * Outside 0 to 360, or not below `maxDegrees`, it is ignored. @default 0
		 */
		// The lowest angle a jog can reach, from `min_angle_deg`. Outside 0 to 360, or not below `maxDegrees`, it is ignored. Default 0.
		minDegrees?: number
		/**
		 * The highest angle a jog can reach. A host fills it from the servo config's
		 * `max_angle_deg`. Outside 0 to 360, or not above `minDegrees`, it is ignored. @default 180
		 */
		// The highest angle a jog can reach, from `max_angle_deg`. Outside 0 to 360, or not above `minDegrees`, it is ignored. Default 180.
		maxDegrees?: number
	}

	const { partID, resourceName, minDegrees, maxDegrees }: Props = $props()

	const client = createResourceClient(
		ServoClient,
		() => partID,
		() => resourceName
	)

	const positionQuery = createResourceQuery(client, 'getPosition', {
		refetchInterval: POLL_INTERVAL_MS,
	})

	const moveMutation = createResourceMutation(client, 'move')

	const { motion, limits, commanded, holdCancel } = untrack(() =>
		useServoState(partID, resourceName)
	)

	const formatDegrees = String

	const sectionErrors = useSectionErrors(() => ({
		queries: [positionQuery],
		mutations: [moveMutation],
	}))

	// Clicks, holds, and slider drags add up to one Move, sent once the row goes quiet.
	const queue = useJogQueue<typeof POSITION_ROW>({
		send: (targets, key) => moveTo(targets.get(key)),
	})

	let stepDegrees = $state<number>(DEFAULT_STEP_DEGREES)

	const range = $derived(resolveServoRange(minDegrees, maxDegrees))
	const lowest = $derived(range.min)
	const highest = $derived(effectiveServoMax(range, limits.userMaxDegrees))

	const blockedReason = $derived.by(() => {
		if (positionQuery.data === undefined) return WAITING_REASON
		if (positionQuery.isError) return READ_FAILED_REASON
		return undefined
	})

	const entry = $derived(queue.entryFor(POSITION_ROW))

	const statusText = $derived.by(() => {
		if (entry?.status === 'sending') return `Moving to ${queuedTarget(entry)}°`
		return entry?.status === 'failed' ? 'Move failed' : ''
	})

	const positionMove = $derived(entry && jogMoveOf(entry))

	function selectStep(next: string | undefined) {
		const selected = Number(next)
		const step = STEP_OPTIONS_DEGREES.find((option) => option === selected)
		if (step !== undefined) stepDegrees = step
	}

	async function moveTo(target: number | undefined) {
		if (target === undefined) {
			throw new Error('The jog has no target.')
		}

		// A jog waits in its queue before it is sent, so the read can fail after the press.
		if (positionQuery.isError) throw new Error(READ_FAILED_REASON)

		const outcome = await motion.run(() => moveMutation.mutateAsync([target]))
		if (outcome === undefined) throw new JogDroppedError('servo')

		recordServoMove(commanded, target, outcome)
		if (outcome !== 'succeeded') {
			throw new Error('The servo did not move.')
		}
	}

	// A jog starts from the last commanded angle when there is one, since the poll can be older than that Move.
	function rangeNow(): JogRange | undefined {
		const start = commanded.degrees ?? positionQuery.data
		return start === undefined ? undefined : { start, min: lowest, max: highest }
	}

	function press(direction: JogDirection) {
		const from = rangeNow()
		if (from === undefined || blockedReason !== undefined) return
		queue.beginHold(POSITION_ROW, direction === 'decrease' ? -stepDegrees : stepDegrees, from)
	}

	// Move takes whole degrees, so a drag snaps to them.
	function seek(target: number) {
		const from = rangeNow()
		if (from === undefined || blockedReason !== undefined) return
		queue.seek(POSITION_ROW, Math.round(target), from)
	}

	function endSeek() {
		queue.endSeek(POSITION_ROW)
	}

	// An effect, not $derived: the read that finds the servo at its commanded angle clears shared
	// state, so a later change the widgets did not command is jogged from the read position.
	$effect(() => {
		if (commanded.degrees !== undefined && positionQuery.data === commanded.degrees) {
			commanded.degrees = undefined
		}
	})

	$effect(() => queue.dispose)

	// Stop raises it, from wherever on the page it renders. It drops a target not yet sent.
	$effect(() => holdCancel.subscribe(queue.cancel))
</script>

{#snippet controls()}
	<Section.Body isLoading={sectionErrors.isLoading}>
		<div class="field-grid w-full min-w-0 gap-y-2">
			<JogRow
				label="Position"
				formatValue={formatDegrees}
				unit="°"
				step={stepDegrees}
				min={lowest}
				max={highest}
				value={positionQuery.data}
				isBusy={motion.isBusy || blockedReason !== undefined}
				{blockedReason}
				move={positionMove}
				notice={entry?.notice}
				onpress={press}
				onrelease={queue.endHold}
				onseek={seek}
				onseekend={endSeek}
			/>
			<Select
				bind:value={() => String(stepDegrees), selectStep}
				label="Step"
				class="max-w-20"
				items={STEP_ITEMS}
			/>
			<StatusLine
				text={statusText}
				isFailure={entry?.status === 'failed'}
			/>
		</div>
	</Section.Body>
{/snippet}

<ControlSection
	title="Quick move"
	class="grow flex-col gap-2"
	{sectionErrors}
>
	{@render controls()}
</ControlSection>
