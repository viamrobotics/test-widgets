<script
	lang="ts"
	module
>
	const DEFAULT_LIMIT_DEGREES = 180
</script>

<script lang="ts">
	import type { EditedTargets } from '#lib/components/useEditedTargets.js'

	import { mdiPlayCircleOutline } from '@mdi/js'
	import { FieldStates, Icon } from '@viamrobotics/prime-ui'
	import FieldMessage from '#lib/components/FieldMessage.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import ResetToCurrentButton from '#lib/components/ResetToCurrentButton.svelte'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { degreesToRadians, formatNumeric } from '#lib/format.js'

	import type { StatusIndicator } from '../../status-indicator.ts'

	import { moveHeldBackReason } from './arm-widget-reasons'
	import { isOutsideJointLimit, type JointLimit } from './joint-position-limits'
	import JointPositionSlider from './JointPositionSlider.svelte'

	interface Props {
		targets: EditedTargets<number>
		positions: number[]
		jointLimitsDegrees: JointLimit[]
		useRadians: boolean
		isMoving?: boolean
		/** The last position read failed, so the position can be out of date and no move is sent. */
		hasReadFailed: boolean
		moveToJointPositions: (jointPositions: number[]) => Promise<void>
	}

	const {
		targets,
		positions,
		jointLimitsDegrees,
		useRadians,
		moveToJointPositions,
		isMoving = false,
		hasReadFailed,
	}: Props = $props()

	const instanceId = $props.id()
	const quickSetLabelId = `${instanceId}-quick-set`

	let hasFailed = $state(false)

	const heldBackReason = $derived(moveHeldBackReason({ isMoving, hasReadFailed }))

	function resolveSliderMin(index: number): number {
		return jointLimitsDegrees[index]?.minDegrees ?? -DEFAULT_LIMIT_DEGREES
	}

	function resolveSliderMax(index: number): number {
		return jointLimitsDegrees[index]?.maxDegrees ?? DEFAULT_LIMIT_DEGREES
	}

	function formatAngle(degrees: number) {
		return useRadians
			? `${formatNumeric(degreesToRadians(degrees))} rad`
			: `${formatNumeric(degrees)}°`
	}

	// A typed target is never clamped, so a joint with known limits says so before Execute sends it.
	function limitIndicator(index: number): StatusIndicator | undefined {
		const limit = jointLimitsDegrees[index]
		if (!limit) return undefined
		if (!isOutsideJointLimit(targets.target(index), limit.minDegrees, limit.maxDegrees)) {
			return undefined
		}

		return {
			state: FieldStates.Error,
			message: `Joint ${index} is outside its limits, ${formatAngle(limit.minDegrees)} to ${formatAngle(limit.maxDegrees)}.`,
		}
	}

	function statusIndicator(index: number): StatusIndicator | undefined {
		const outsideLimit = limitIndicator(index)
		if (outsideLimit) return outsideLimit

		const drift = targets.drift(index)
		if (drift !== undefined) {
			return {
				state: FieldStates.Warn,
				message: `Arm moved ${formatAngle(drift)} since you edited joint ${index}.`,
			}
		}

		if (isMoving && targets.isEdited(index)) {
			return { state: FieldStates.Info, message: 'The arm is moving. Your edit is kept.' }
		}

		return undefined
	}

	async function execute() {
		if (heldBackReason !== undefined) return
		hasFailed = false
		try {
			await moveToJointPositions(positions.map((_, index) => targets.target(index)))
		} catch {
			// The section's error indicator carries the error itself.
			hasFailed = true
		}
	}

	function resetToZero() {
		for (const index of positions.keys()) {
			targets.edit(index, 0)
		}
	}
</script>

<div class="flex flex-col gap-2">
	{#each [...positions.keys()] as index (index)}
		{@const indicator = statusIndicator(index)}
		{@const current = formatAngle(positions[index] ?? 0)}
		<div class="flex items-center gap-1">
			<!-- The message anchors on the slider alone. The reset button beside it has its own tooltip. -->
			<FieldMessage
				class="flex-1"
				message={indicator?.message}
				state={indicator?.state}
			>
				{#snippet children(field)}
					<JointPositionSlider
						label="Joint {index}"
						bind:value={
							() => targets.target(index),
							(degrees) => {
								targets.edit(index, degrees)
							}
						}
						minDegrees={resolveSliderMin(index)}
						maxDegrees={resolveSliderMax(index)}
						{useRadians}
						state={indicator?.state}
						describedBy={field['aria-describedby']}
					/>
				{/snippet}
			</FieldMessage>
			<ResetToCurrentButton
				label="joint {index}"
				{current}
				isEdited={targets.isEdited(index)}
				onreset={() => {
					targets.reset(index)
				}}
			/>
		</div>
	{/each}
</div>

<div class="flex flex-col gap-1">
	<span
		id={quickSetLabelId}
		class="control-label"
	>
		Quick set
	</span>
	<div
		aria-labelledby={quickSetLabelId}
		class="flex flex-wrap gap-2"
		role="group"
	>
		<button
			class="button button-compact"
			type="button"
			onclick={resetToZero}
		>
			Set fields to 0
		</button>
		<button
			class="button button-compact"
			type="button"
			onclick={() => {
				targets.resetAll()
			}}
		>
			Set fields to current
		</button>
	</div>
</div>

<!-- The right padding is the reset column, so the button ends where the sliders do. -->
<div class="flex items-center gap-2 pr-7">
	<div class="min-w-0 flex-1">
		<StatusLine
			text={hasFailed ? 'Move failed' : ''}
			isFailure={hasFailed}
		/>
	</div>
	<span role="status">
		{#if isMoving}
			<span class="badge badge-success">Arm is moving</span>
		{/if}
	</span>
	<HeldBack reason={heldBackReason}>
		{#snippet children(heldBack)}
			<button
				class="button button-dark button-compact"
				type="button"
				{...heldBack}
				onclick={execute}
			>
				<Icon
					icon={mdiPlayCircleOutline}
					size="sm"
				/>
				Move arm
			</button>
		{/snippet}
	</HeldBack>
</div>
