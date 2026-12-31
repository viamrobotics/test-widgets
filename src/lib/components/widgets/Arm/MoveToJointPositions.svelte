<script lang="ts">
	import type { HoldCancelSignal } from '#lib/components/hold-cancel-signal.js'

	import { ToggleButtons } from '@viamrobotics/prime-controls'
	import AngleUnitToggle from '#lib/components/AngleUnitToggle.svelte'
	import CopyButton from '#lib/components/CopyButton.svelte'
	import PasteButton from '#lib/components/PasteButton.svelte'
	import { useEditedTargets } from '#lib/components/useEditedTargets.js'
	import { degreesToRadians, formatNumeric, radiansToDegrees } from '#lib/format.js'

	import { type JointLimit } from './joint-position-limits'
	import JointPositionEditor from './JointPositionEditor.svelte'
	import JointPositionJogging from './JointPositionJogging.svelte'
	import {
		CONTROL_MODE_ITEMS,
		CONTROL_MODES,
		type ControlMode,
		JOINT_DRIFT_DEGREES,
	} from './move-to-joint-positions'

	interface Props {
		positions: number[]
		jointLimitsDegrees: JointLimit[]
		isMoving?: boolean
		/** The last position read failed, so the position can be out of date and no move is sent. */
		hasReadFailed: boolean
		/** Raised by the arm's Stop. A jog still waiting to be sent is dropped on it. */
		holdCancel: HoldCancelSignal
		/** Sends the move. Rejects when it fails. */
		moveToJointPositions: (jointPositions: number[]) => Promise<void>
	}

	const {
		positions,
		moveToJointPositions,
		jointLimitsDegrees,
		isMoving = false,
		hasReadFailed,
		holdCancel,
	}: Props = $props()

	const targets = useEditedTargets<number>(
		(index) => positions[index] ?? 0,
		() => JOINT_DRIFT_DEGREES
	)

	let useRadians = $state(false)
	let controlMode = $state<ControlMode>('Jogging')

	const desiredPositions = $derived(positions.map((_, index) => targets.target(index))) // in degrees
	const isJoggingMode = $derived(controlMode === 'Jogging')
	const displayPositions = $derived(desiredPositions.map((degrees) => toDisplayAngle(degrees)))
	const copyData = $derived(`[${displayPositions.map((v) => formatNumeric(v)).join(', ')}]`)

	function resolveJointMin(index: number): number {
		return jointLimitsDegrees[index]?.minDegrees ?? -180
	}

	function resolveJointMax(index: number): number {
		return jointLimitsDegrees[index]?.maxDegrees ?? 180
	}

	function toDisplayAngle(degrees: number) {
		return useRadians ? degreesToRadians(degrees) : degrees
	}

	function selectMode(next: string | undefined) {
		const nextMode = CONTROL_MODES.find((mode) => mode === next)
		if (nextMode) {
			controlMode = nextMode
		}
	}

	function isNumberList(data: unknown): data is number[] {
		return Array.isArray(data) && data.every((entry) => typeof entry === 'number')
	}

	function onpaste(data: string): boolean {
		let parsed: unknown
		try {
			parsed = JSON.parse(data)
		} catch {
			return false
		}

		if (!isNumberList(parsed)) return false

		for (const [index, pos] of parsed.slice(0, positions.length).entries()) {
			const degrees = useRadians ? radiansToDegrees(pos) : pos
			targets.edit(
				index,
				Math.min(Math.max(degrees, resolveJointMin(index)), resolveJointMax(index))
			)
		}

		return true
	}
</script>

<div class="flex min-w-0 flex-col gap-2">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<ToggleButtons
			bind:value={() => controlMode, selectMode}
			aria-label="Control mode"
			items={CONTROL_MODE_ITEMS}
		/>
		<div class="flex items-center gap-1">
			{#if !isJoggingMode}
				<CopyButton data={copyData} />
				<PasteButton {onpaste} />
			{/if}
			<AngleUnitToggle bind:useRadians />
		</div>
	</div>

	{#if isJoggingMode}
		<JointPositionJogging
			{positions}
			{holdCancel}
			{moveToJointPositions}
			{jointLimitsDegrees}
			{useRadians}
			{isMoving}
			{hasReadFailed}
		/>
	{:else}
		<JointPositionEditor
			{targets}
			{positions}
			{moveToJointPositions}
			{useRadians}
			{jointLimitsDegrees}
			{isMoving}
			{hasReadFailed}
		/>
	{/if}
</div>
