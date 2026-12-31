<script lang="ts">
	import type { HoldCancelSignal } from '#lib/components/hold-cancel-signal.js'
	import type { JogDirection } from '#lib/components/jog-move.js'

	import { Select } from '@viamrobotics/prime-controls'
	import JogRow from '#lib/components/JogRow.svelte'
	import {
		jogMoveOf,
		type JogQueueEntry,
		type JogRange,
		queuedTarget,
		useJogQueue,
	} from '#lib/components/useJogQueue.svelte.js'
	import { degreesToRadians, formatNumeric } from '#lib/format.js'

	import type { JointLimit } from './joint-position-limits'

	import { moveHeldBackReason } from './arm-widget-reasons'
	import {
		DEFAULT_JOG_STEP_DEGREES,
		JOG_STEP_ITEMS,
		JOG_STEP_OPTIONS_DEGREES,
		type JogStepDegrees,
	} from './joint-position-jogging'

	interface Props {
		positions: number[]
		/** Per-joint limits a jog target is clamped to. A joint with no entry is not clamped. */
		jointLimitsDegrees: JointLimit[]
		useRadians: boolean
		isMoving: boolean
		/** The last position read failed, so the position can be out of date and no move is sent. */
		hasReadFailed: boolean
		/** Raised by the arm's Stop. A jog still waiting to be sent is dropped on it. */
		holdCancel: HoldCancelSignal
		/** Sends the move. Rejects when it fails, and with a `JogDroppedError` when nothing was sent. */
		moveToJointPositions: (jointPositions: number[]) => Promise<void>
	}

	const {
		positions,
		jointLimitsDegrees,
		useRadians,
		isMoving,
		hasReadFailed,
		holdCancel,
		moveToJointPositions,
	}: Props = $props()

	const queue = useJogQueue<number>({
		send: (targetsByJoint) =>
			moveToJointPositions(
				positions.map((position, index) => targetsByJoint.get(index) ?? position)
			),
	})

	let jogStepDegrees = $state<JogStepDegrees>(DEFAULT_JOG_STEP_DEGREES)

	const angleSuffix = $derived(useRadians ? 'rad' : '°')

	$effect(() => queue.dispose)

	$effect(() => holdCancel.subscribe(queue.cancel))

	function heldBackReason(jointIndex: number) {
		const armReason = moveHeldBackReason({ isMoving, hasReadFailed })
		if (armReason !== undefined) return armReason
		if (queue.entryFor(jointIndex)?.status === 'sending') {
			return `Wait for the move of joint ${jointIndex} to finish.`
		}

		return undefined
	}

	function formatAngleValue(degrees: number) {
		return formatNumeric(useRadians ? degreesToRadians(degrees) : degrees)
	}

	function formatAngle(degrees: number) {
		return `${formatAngleValue(degrees)}${useRadians ? ` ${angleSuffix}` : angleSuffix}`
	}

	function rangeFor(jointIndex: number): JogRange {
		return {
			start: positions[jointIndex] ?? 0,
			min: jointLimitsDegrees[jointIndex]?.minDegrees ?? Number.NEGATIVE_INFINITY,
			max: jointLimitsDegrees[jointIndex]?.maxDegrees ?? Number.POSITIVE_INFINITY,
		}
	}

	function stepFor(direction: JogDirection) {
		return direction === 'decrease' ? -jogStepDegrees : jogStepDegrees
	}

	function selectStep(next: string | undefined) {
		const selected = Number(next)
		const step = JOG_STEP_OPTIONS_DEGREES.find((option) => option === selected)
		if (step !== undefined) jogStepDegrees = step
	}

	function pressJoint(jointIndex: number, direction: JogDirection) {
		if (heldBackReason(jointIndex) !== undefined) return
		queue.beginHold(jointIndex, stepFor(direction), rangeFor(jointIndex))
	}

	function seekJoint(jointIndex: number, target: number) {
		if (heldBackReason(jointIndex) !== undefined) return
		queue.seek(jointIndex, target, rangeFor(jointIndex))
	}

	function formatTarget(entry: JogQueueEntry<number>) {
		return formatAngle(queuedTarget(entry))
	}

	function describeEntry(entry: JogQueueEntry<number>) {
		const target = formatTarget(entry)
		switch (entry.status) {
			case 'dropped': {
				// The row announces its notice itself.
				return ''
			}
			case 'queuing': {
				return `Joint ${entry.key} will move to ${target}`
			}
			case 'sending': {
				return `Moving joint ${entry.key} to ${target}`
			}
			case 'sent': {
				return `Joint ${entry.key} moved to ${target}`
			}
			case 'failed': {
				return `Move of joint ${entry.key} to ${target} failed`
			}
			default: {
				const exhaustive: never = entry.status
				return exhaustive
			}
		}
	}
</script>

<div class="field-grid gap-y-1">
	<Select
		bind:value={() => String(jogStepDegrees), selectStep}
		label="Jog step"
		class="max-w-20"
		items={JOG_STEP_ITEMS}
	/>
	{#each positions as position, index (index)}
		{@const entry = queue.entryFor(index)}
		{@const reason = heldBackReason(index)}
		<JogRow
			label="Joint {index}"
			formatValue={formatAngleValue}
			unit={angleSuffix}
			step={jogStepDegrees}
			stepUnit="°"
			min={jointLimitsDegrees[index]?.minDegrees}
			max={jointLimitsDegrees[index]?.maxDegrees}
			value={position}
			isBusy={reason !== undefined}
			blockedReason={reason}
			move={entry && jogMoveOf(entry)}
			notice={entry?.notice}
			onpress={(direction) => {
				pressJoint(index, direction)
			}}
			onrelease={queue.endHold}
			onseek={(target) => {
				seekJoint(index, target)
			}}
			onseekend={() => {
				queue.endSeek(index)
			}}
		/>
		<!-- Mounted for every joint, empty while idle, so a screen reader is already watching it when a step starts. Absolute, so it takes no grid row. -->
		<span
			class="sr-only"
			role="status"
		>
			{#if entry}
				{describeEntry(entry)}
			{/if}
		</span>
	{/each}
</div>
