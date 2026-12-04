<script lang="ts">
	import type { JogDirection } from '#lib/components/jog-move.js'

	import { Select } from '@viamrobotics/prime-controls'
	import JogRow from '#lib/components/JogRow.svelte'
	import {
		type JogQueueEntry,
		type JogRange,
		queuedTarget,
		useJogQueue,
	} from '#lib/components/useJogQueue.svelte.js'
	import { degreesToRadians, formatNumeric } from '#lib/format.js'

	import type { JointLimit } from './joint-position-limits'

	const JOG_STEP_OPTIONS_DEGREES = [1, 5, 10, 15] as const
	type JogStepDegrees = (typeof JOG_STEP_OPTIONS_DEGREES)[number]
	const DEFAULT_JOG_STEP_DEGREES: JogStepDegrees = 5
	const JOG_STEP_ITEMS = JOG_STEP_OPTIONS_DEGREES.map((step) => ({
		value: String(step),
		label: `${step}°`,
	}))

	interface Props {
		positions: number[]
		/** Per-joint limits a jog target is clamped to. A joint with no entry is not clamped. */
		jointLimitsDegrees: JointLimit[]
		useRadians: boolean
		isMoving: boolean
		/** Sends the move. Rejects when it fails. */
		moveToJointPositions: (jointPositions: number[]) => Promise<void>
	}

	const { positions, jointLimitsDegrees, useRadians, isMoving, moveToJointPositions }: Props =
		$props()

	let jogStepDegrees = $state<JogStepDegrees>(DEFAULT_JOG_STEP_DEGREES)

	const queue = useJogQueue<number>({
		send: (targetsByJoint) =>
			moveToJointPositions(
				positions.map((position, index) => targetsByJoint.get(index) ?? position)
			),
	})

	$effect(() => queue.dispose)

	const MOVING_REASON = 'Wait for the arm to stop moving.'

	const heldBackReason = (jointIndex: number) => {
		if (isMoving) return MOVING_REASON
		if (queue.entryFor(jointIndex)?.status === 'sending') {
			return `Wait for the move of joint ${jointIndex} to finish.`
		}
		return undefined
	}

	const angleSuffix = $derived(useRadians ? 'rad' : '°')

	const formatAngleValue = (degrees: number) =>
		formatNumeric(useRadians ? degreesToRadians(degrees) : degrees)

	const formatAngle = (degrees: number) =>
		`${formatAngleValue(degrees)}${useRadians ? ` ${angleSuffix}` : angleSuffix}`

	const rangeFor = (jointIndex: number): JogRange => ({
		start: positions[jointIndex] ?? 0,
		min: jointLimitsDegrees[jointIndex]?.minDegrees ?? Number.NEGATIVE_INFINITY,
		max: jointLimitsDegrees[jointIndex]?.maxDegrees ?? Number.POSITIVE_INFINITY,
	})

	const stepFor = (direction: JogDirection) =>
		direction === 'decrease' ? -jogStepDegrees : jogStepDegrees

	const selectStep = (next: string | undefined) => {
		const selected = Number(next)
		const step = JOG_STEP_OPTIONS_DEGREES.find((option) => option === selected)
		if (step !== undefined) jogStepDegrees = step
	}

	const pressJoint = (jointIndex: number, direction: JogDirection) => {
		if (heldBackReason(jointIndex) !== undefined) return
		queue.beginHold(jointIndex, stepFor(direction), rangeFor(jointIndex))
	}

	const seekJoint = (jointIndex: number, target: number) => {
		if (heldBackReason(jointIndex) !== undefined) return
		queue.seek(jointIndex, target, rangeFor(jointIndex))
	}

	const formatTarget = (entry: JogQueueEntry<number>) => formatAngle(queuedTarget(entry))

	const describeEntry = (entry: JogQueueEntry<number>) => {
		const target = formatTarget(entry)
		switch (entry.status) {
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
		items={JOG_STEP_ITEMS}
		bind:value={() => String(jogStepDegrees), selectStep}
		label="Jog step"
		class="max-w-20"
	/>
	{#each positions as position, index (index)}
		{@const entry = queue.entryFor(index)}
		{@const reason = heldBackReason(index)}
		<JogRow
			label="Joint {index}"
			value={position}
			formatValue={formatAngleValue}
			unit={angleSuffix}
			step={jogStepDegrees}
			stepUnit="°"
			min={jointLimitsDegrees[index]?.minDegrees}
			max={jointLimitsDegrees[index]?.maxDegrees}
			isBusy={reason !== undefined}
			blockedReason={reason}
			move={entry && { target: queuedTarget(entry), status: entry.status }}
			onPress={(direction) => {
				pressJoint(index, direction)
			}}
			onRelease={queue.endHold}
			onSeek={(target) => {
				seekJoint(index, target)
			}}
			onSeekEnd={() => {
				queue.endSeek(index)
			}}
		/>
		<!-- Mounted for every joint, empty while idle, so a screen reader is already watching it when a step starts. Absolute, so it takes no grid row. -->
		<span
			role="status"
			class="sr-only"
		>
			{#if entry}
				{describeEntry(entry)}
			{/if}
		</span>
	{/each}
</div>
