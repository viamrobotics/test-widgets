<script
	lang="ts"
	module
>
	const DEFAULT_LIMIT_DEGREES = 180
</script>

<script lang="ts">
	import type { EditedTargets } from '#lib/components/useEditedTargets.js'

	import { mdiPlayCircleOutline } from '@mdi/js'
	import { FieldStates, Icon, Tooltip } from '@viamrobotics/prime-ui'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import ResetToCurrentButton from '#lib/components/ResetToCurrentButton.svelte'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { degreesToRadians, formatNumeric } from '#lib/format.js'
	import { SvelteSet } from 'svelte/reactivity'

	import type { StatusIndicator } from '../../status-indicator.ts'

	import { MOVING_REASON } from './arm-widget-reasons'
	import { isOutsideJointLimit, type JointLimit } from './joint-position-limits'
	import JointPositionSlider from './JointPositionSlider.svelte'

	interface Props {
		targets: EditedTargets<number>
		positions: number[]
		jointLimitsDegrees: JointLimit[]
		useRadians: boolean
		isMoving?: boolean
		moveToJointPositions: (jointPositions: number[]) => Promise<void>
	}

	const {
		targets,
		positions,
		jointLimitsDegrees,
		useRadians,
		moveToJointPositions,
		isMoving = false,
	}: Props = $props()

	const instanceId = $props.id()
	const quickSetLabelId = `${instanceId}-quick-set`
	function messageId(index: number) {
		return `${instanceId}-joint-${index}-message`
	}

	// Which joints' tooltips are open. An open tooltip describes the slider itself, so the hidden copy of its message goes while it is open.
	const openTooltips = new SvelteSet<number>()

	let statusText = $state('')

	const movingReason = $derived(isMoving ? MOVING_REASON : undefined)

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
		if (movingReason !== undefined) return
		statusText = ''
		try {
			await moveToJointPositions(positions.map((_, index) => targets.target(index)))
		} catch {
			// The section's error indicator carries the error itself.
			statusText = 'Move failed'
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
		{@const isTooltipOpen = openTooltips.has(index)}
		<div class="flex items-center gap-1">
			<!-- The tooltip anchors on the slider alone. The reset button beside it has its own tooltip. -->
			<Tooltip
				bind:open={
					() => isTooltipOpen,
					(open) => {
						if (open) openTooltips.add(index)
						else openTooltips.delete(index)
					}
				}
				disabled={!indicator}
			>
				<Tooltip.Trigger class="block min-w-0 flex-1">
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
					class="sr-only"
				>
					{indicator.message}
				</span>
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
		aria-labelledby={quickSetLabelId}
		class="flex flex-wrap gap-2"
		role="group"
	>
		<button
			class="button button-xs"
			type="button"
			onclick={resetToZero}
		>
			Set fields to 0
		</button>
		<button
			class="button button-xs"
			type="button"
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
	<span role="status">
		{#if isMoving}
			<span class="badge badge-success">Arm is moving</span>
		{/if}
	</span>
</div>
<StatusLine text={statusText} />
