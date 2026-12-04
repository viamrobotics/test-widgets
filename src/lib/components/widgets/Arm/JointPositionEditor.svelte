<script lang="ts">
	import type { EditedTargets } from '#lib/components/use-edited-targets.svelte.js'

	import { mdiPlayCircleOutline } from '@mdi/js'
	import { type FieldState, FieldStates, Icon, Tooltip } from '@viamrobotics/prime-ui'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import ResetToCurrentButton from '#lib/components/ResetToCurrentButton.svelte'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { degreesToRadians, formatNumeric } from '#lib/format.js'
	import { SvelteSet } from 'svelte/reactivity'

	import { isOutsideJointLimit, type JointLimit } from './joint-position-limits'
	import JointPositionSlider from './JointPositionSlider.svelte'

	interface Props {
		targets: EditedTargets<number>
		positions: number[]
		jointLimitsDegrees: JointLimit[]
		useRadians: boolean
		moveToJointPositions: (jointPositions: number[]) => Promise<void>
		isMoving?: boolean
	}

	const {
		targets,
		positions,
		jointLimitsDegrees,
		useRadians,
		moveToJointPositions,
		isMoving = false,
	}: Props = $props()

	const DEFAULT_LIMIT_DEGREES = 180

	interface StatusIndicator {
		state: FieldState
		message: string
	}

	const instanceId = $props.id()
	const quickSetLabelId = `${instanceId}-quick-set`
	const messageId = (index: number) => `${instanceId}-joint-${index}-message`

	const MOVING_REASON = 'Wait for the arm to stop moving.'
	const movingReason = $derived(isMoving ? MOVING_REASON : undefined)

	// Which joints' tooltips are open. An open tooltip describes the slider itself, so the hidden copy of its message goes while it is open.
	const openTooltips = new SvelteSet<number>()

	const getSliderMin = (index: number): number =>
		jointLimitsDegrees[index]?.minDegrees ?? -DEFAULT_LIMIT_DEGREES
	const getSliderMax = (index: number): number =>
		jointLimitsDegrees[index]?.maxDegrees ?? DEFAULT_LIMIT_DEGREES

	const formatAngle = (degrees: number) =>
		useRadians ? `${formatNumeric(degreesToRadians(degrees))} rad` : `${formatNumeric(degrees)}°`

	// A typed target is never clamped, so a joint with known limits says so before Execute sends it.
	const limitIndicator = (index: number): StatusIndicator | undefined => {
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

	const statusIndicator = (index: number): StatusIndicator | undefined => {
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

	let statusText = $state('')

	const execute = async () => {
		if (movingReason !== undefined) return
		statusText = ''
		try {
			await moveToJointPositions(positions.map((_, index) => targets.target(index)))
		} catch {
			// The section's error indicator carries the error itself.
			statusText = 'Move failed'
		}
	}

	const resetToZero = () => {
		for (const index of positions.keys()) {
			targets.edit(index, 0)
		}
	}
</script>

<div class="flex flex-col gap-2">
	{#each [...positions.keys()] as index (index)}
		{@const indicator = statusIndicator(index)}
		{@const current = formatAngle(positions[index] ?? 0)}
		{@const isTooltipOpen = openTooltips.has(index)}
		<div class="flex items-center gap-1">
			<!-- The tooltip anchors on the slider alone. The reset button beside it has its own tooltip. -->
			<Tooltip
				disabled={!indicator}
				bind:open={
					() => isTooltipOpen,
					(open) => {
						if (open) openTooltips.add(index)
						else openTooltips.delete(index)
					}
				}
			>
				<Tooltip.Trigger class="block min-w-0 flex-1">
					<JointPositionSlider
						label="Joint {index}"
						value={targets.target(index)}
						onValueChange={(degrees) => {
							targets.edit(index, degrees)
						}}
						minDegrees={getSliderMin(index)}
						maxDegrees={getSliderMax(index)}
						{useRadians}
						state={indicator?.state}
						describedBy={indicator && !isTooltipOpen ? messageId(index) : undefined}
					/>
				</Tooltip.Trigger>
				<Tooltip.Content>{indicator?.message}</Tooltip.Content>
			</Tooltip>
			<ResetToCurrentButton
				label="joint {index}"
				{current}
				isEdited={targets.isEdited(index)}
				onreset={() => {
					targets.reset(index)
				}}
			/>
			{#if indicator && !isTooltipOpen}
				<!-- The tooltip is not in the page until it opens, so the slider is described by this copy until then. -->
				<span
					id={messageId(index)}
					class="sr-only">{indicator.message}</span
				>
			{/if}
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
		role="group"
		aria-labelledby={quickSetLabelId}
		class="flex flex-wrap gap-2"
	>
		<button
			type="button"
			class="button button-xs"
			onclick={resetToZero}
		>
			Set fields to 0
		</button>
		<button
			type="button"
			class="button button-xs"
			onclick={() => {
				targets.resetAll()
			}}
		>
			Set fields to current
		</button>
	</div>
</div>

<div class="flex items-center gap-2">
	<HeldBack reason={movingReason}>
		{#snippet children(heldBack)}
			<button
				type="button"
				class="button button-dark button-compact"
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
	<span role="status">
		{#if isMoving}
			<span class="badge badge-success">Arm is moving</span>
		{/if}
	</span>
</div>
<StatusLine text={statusText} />
