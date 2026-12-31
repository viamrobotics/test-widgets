<script
	lang="ts"
	module
>
	const DEFAULT_SPEED = 50
	const BUSY_REASON = 'Wait for the move in flight to finish.'
	// Tight enough to catch a real move, loose enough to ignore encoder noise.
	const DRIFT_THRESHOLD_MM = 1
</script>

<script lang="ts">
	import { mdiBackupRestore, mdiPlayCircleOutline } from '@mdi/js'
	import { NumberField } from '@viamrobotics/prime-controls'
	import { Icon } from '@viamrobotics/prime-ui'
	import FieldMessage from '#lib/components/FieldMessage.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import { findLongestText } from '#lib/components/longest-text.js'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { useEditedTargets } from '#lib/components/useEditedTargets.js'
	import { formatNumeric } from '#lib/format.js'
	import { SvelteMap } from 'svelte/reactivity'

	import type { StatusIndicator } from '../../status-indicator'

	interface Props {
		/** The live position of each axis in mm. A position that is not edited follows it. */
		positions: number[]
		/**
		 * True while another motion call is in flight, which holds back Execute. Execute is also held
		 * back, with the reason in a tooltip, while a position is empty or a speed is empty or not above 0.
		 * @default false
		 */
		isBusy?: boolean
		/**
		 * True once the last position read failed. The positions can be out of date then, so Execute is
		 * held back.
		 */
		hasReadFailed: boolean
		/**
		 * True once the last move failed, which says so beside Execute.
		 * @default false
		 */
		hasFailed?: boolean
		moveToPosition: (newPos: number[], speeds: number[]) => void
	}

	const {
		positions,
		moveToPosition,
		isBusy = false,
		hasReadFailed,
		hasFailed = false,
	}: Props = $props()

	const editedSpeeds = new SvelteMap<number, number>()
	const instanceId = $props.id()

	const targets = useEditedTargets<number>(
		(index) => positions[index] ?? 0,
		() => DRIFT_THRESHOLD_MM
	)

	const currentTexts = $derived(positions.map((position) => `${formatNumeric(position)} mm`))
	// Every reset button takes the width of the longest live position, so the buttons line up.
	const longestCurrentText = $derived(findLongestText(currentTexts))

	const desiredSpeeds = $derived(
		positions.map((_, index) => editedSpeeds.get(index) ?? DEFAULT_SPEED)
	)

	const desiredPositions = $derived(positions.map((_, index) => targets.target(index)))

	const blockedReason = $derived.by(() => {
		if (desiredPositions.some((value) => Number.isNaN(value))) {
			return 'Enter a position for every axis.'
		}

		if (desiredSpeeds.some((value) => isSpeedInvalid(value))) {
			return 'Enter a speed above 0 mm/s for every axis.'
		}

		return undefined
	})

	const heldBackReason = $derived.by(() => {
		if (isBusy) return BUSY_REASON
		if (hasReadFailed) return "Can't read the gantry's position."
		return blockedReason
	})

	function driftMessage(index: number) {
		const drift = targets.drift(index)
		return drift === undefined
			? undefined
			: `Gantry moved ${formatNumeric(drift)} mm since you edited axis ${index}.`
	}

	// An emptied field is held as NaN, so the field stays empty while typing and Execute waits.
	function fromField(value: number | undefined) {
		return value !== undefined && Number.isFinite(value) ? value : Number.NaN
	}

	function toField(value: number | undefined) {
		return value === undefined || Number.isNaN(value) ? undefined : value
	}

	// The gantry rejects a speed of 0 or below, so the form holds it back before it is sent.
	function isSpeedInvalid(speed: number | undefined) {
		return speed === undefined || Number.isNaN(speed) || speed <= 0
	}

	function execute() {
		if (heldBackReason !== undefined) {
			return
		}

		moveToPosition(desiredPositions, desiredSpeeds)
	}

	// An empty field is an error, a drifted one a warning.
	function positionNote(index: number): StatusIndicator | undefined {
		if (Number.isNaN(desiredPositions[index])) {
			return { state: 'error', message: 'Enter a position.' }
		}

		const message = driftMessage(index)
		return message === undefined ? undefined : { state: 'warn', message }
	}

	function speedNote(index: number): StatusIndicator | undefined {
		return isSpeedInvalid(desiredSpeeds[index])
			? { state: 'error', message: 'Enter a speed above 0 mm/s.' }
			: undefined
	}

	function resetFields() {
		targets.resetAll()
		editedSpeeds.clear()
	}

	function setPosition(index: number, value: number | undefined) {
		targets.edit(index, fromField(value))
	}

	function setSpeed(index: number, value: number | undefined) {
		editedSpeeds.set(index, fromField(value))
	}
</script>

<div class="flex min-w-0 flex-col gap-2">
	<div class="@container flex flex-col gap-2">
		{#each [...positions.keys()] as index (index)}
			{@const positionHint = positionNote(index)}
			{@const speedHint = speedNote(index)}
			{@const current = currentTexts[index] ?? '-'}
			{@const axisLabelId = `${instanceId}-axis-${index}`}
			<div
				aria-labelledby={axisLabelId}
				class="flex flex-col gap-1"
				role="group"
			>
				<span
					id={axisLabelId}
					class="text-subtle-1 text-xs"
				>
					Axis {index}
				</span>
				<!-- Stacked, the two labels share a column. Position and Speed share a row only where a reset with a long live position still fits. -->
				<div
					class="field-grid gap-y-2 @min-[34.5rem]:grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,1fr)] @min-[34.5rem]:*:col-span-2!"
				>
					<FieldMessage
						message={positionHint?.message}
						state={positionHint?.state}
					>
						{#snippet children(field)}
							<NumberField
								bind:value={
									() => toField(desiredPositions[index]), (value) => setPosition(index, value)
								}
								label="Position"
								suffix="mm"
								step={0.01}
								state={positionHint?.state}
								clearable
								action={{
									icon: mdiBackupRestore,
									label: `Reset Axis ${index} position to ${current}`,
									text: current,
									longestText: longestCurrentText,
									disabled: !targets.isEdited(index),
									onclick: () => {
										targets.reset(index)
									},
								}}
								{...field}
							/>
						{/snippet}
					</FieldMessage>
					<FieldMessage
						message={speedHint?.message}
						state={speedHint?.state}
					>
						{#snippet children(field)}
							<NumberField
								bind:value={() => toField(desiredSpeeds[index]), (value) => setSpeed(index, value)}
								label="Speed"
								suffix="mm/s"
								step={0.1}
								state={speedHint?.state}
								clearable
								{...field}
							/>
						{/snippet}
					</FieldMessage>
				</div>
			</div>
		{/each}
	</div>

	<div class="flex items-center gap-2">
		<button
			class="button button-compact"
			type="button"
			onclick={resetFields}
		>
			Reset fields
		</button>
		<div class="min-w-0 flex-1 text-right">
			<StatusLine
				text={hasFailed ? 'Move failed' : ''}
				isFailure={hasFailed}
			/>
		</div>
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
					Execute
				</button>
			{/snippet}
		</HeldBack>
	</div>
</div>
