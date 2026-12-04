<script lang="ts">
	import { mdiBackupRestore, mdiPlayCircleOutline } from '@mdi/js'
	import { NumberField } from '@viamrobotics/prime-controls'
	import { type FieldState, Hint, Icon } from '@viamrobotics/prime-ui'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import { useEditedTargets } from '#lib/components/use-edited-targets.svelte.js'
	import { formatNumeric } from '#lib/format.js'
	import { SvelteMap } from 'svelte/reactivity'

	interface Props {
		positions: number[]
		moveTo: (newPos: number[], speeds: number[]) => void
		/**
		 * True while another motion call is in flight, which holds back Execute. Execute is also held
		 * back, with the reason in a tooltip, while a position is empty or a speed is empty or not above 0.
		 * @default false
		 */
		isBusy?: boolean
	}

	const DEFAULT_SPEED = 50
	const BUSY_REASON = 'Wait for the move in flight to finish.'
	// Tight enough to catch a real move, loose enough to ignore encoder noise.
	const DRIFT_THRESHOLD_MM = 1

	const { positions, moveTo, isBusy = false }: Props = $props()

	const editedSpeeds = new SvelteMap<number, number>()
	const desiredSpeeds = $derived(
		positions.map((_, index) => editedSpeeds.get(index) ?? DEFAULT_SPEED)
	)

	const targets = useEditedTargets<number>(
		(index) => positions[index] ?? 0,
		() => DRIFT_THRESHOLD_MM
	)
	const desiredPositions = $derived(positions.map((_, index) => targets.target(index)))

	const driftMessage = (index: number) => {
		const drift = targets.drift(index)
		return drift === undefined
			? undefined
			: `Gantry moved ${formatNumeric(drift)} mm since you edited axis ${index}.`
	}

	// An emptied field is held as NaN, so the field stays empty while typing and Execute waits.
	const fromField = (value: number | undefined) =>
		value !== undefined && Number.isFinite(value) ? value : Number.NaN
	const toField = (value: number | undefined) =>
		value === undefined || Number.isNaN(value) ? undefined : value

	// The gantry rejects a speed of 0 or below, so the form holds it back before it is sent.
	const isSpeedInvalid = (speed: number | undefined) =>
		speed === undefined || Number.isNaN(speed) || speed <= 0

	const blockedReason = $derived.by(() => {
		if (desiredPositions.some((value) => Number.isNaN(value))) {
			return 'Enter a position for every axis.'
		}
		if (desiredSpeeds.some((value) => isSpeedInvalid(value))) {
			return 'Enter a speed above 0 mm/s for every axis.'
		}
		return undefined
	})
	const heldBackReason = $derived(isBusy ? BUSY_REASON : blockedReason)

	const execute = () => {
		if (heldBackReason !== undefined) {
			return
		}
		moveTo(desiredPositions, desiredSpeeds)
	}

	interface FieldNote {
		state: FieldState
		message: string
	}

	/** What the Position field says under itself: an empty field is an error, a drifted one a warning. */
	const positionNote = (index: number): FieldNote | undefined => {
		if (Number.isNaN(desiredPositions[index])) {
			return { state: 'error', message: 'Enter a position.' }
		}
		const message = driftMessage(index)
		return message === undefined ? undefined : { state: 'warn', message }
	}

	const speedNote = (index: number): FieldNote | undefined =>
		isSpeedInvalid(desiredSpeeds[index])
			? { state: 'error', message: 'Enter a speed above 0 mm/s.' }
			: undefined

	const setPosition = (index: number, value: number | undefined) => {
		targets.edit(index, fromField(value))
	}

	const setSpeed = (index: number, value: number | undefined) => {
		editedSpeeds.set(index, fromField(value))
	}

	const instanceId = $props.id()
</script>

<div class="flex min-w-0 flex-col gap-3">
	<div class="flex flex-col gap-3">
		{#each [...positions.keys()] as index (index)}
			{@const positionHint = positionNote(index)}
			{@const speedHint = speedNote(index)}
			{@const current = `${formatNumeric(positions[index])} mm`}
			{@const axisLabelId = `${instanceId}-axis-${index}`}
			{@const positionHintId = `${instanceId}-position-note-${index}`}
			{@const speedHintId = `${instanceId}-speed-note-${index}`}
			<div
				role="group"
				aria-labelledby={axisLabelId}
				class="flex flex-col gap-1"
			>
				<span
					id={axisLabelId}
					class="text-subtle-1 text-xs"
				>
					Axis {index}
				</span>
				<div class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9.5rem),1fr))] gap-2">
					<div class="flex min-w-0 flex-col gap-1">
						<NumberField
							label="Position"
							suffix="mm"
							step={0.01}
							state={positionHint?.state}
							aria-describedby={positionHint === undefined ? undefined : positionHintId}
							clearable
							action={{
								icon: mdiBackupRestore,
								label: `Reset Axis ${index} position to ${current}`,
								disabled: !targets.isEdited(index),
								onclick: () => {
									targets.reset(index)
								},
							}}
							bind:value={
								() => toField(desiredPositions[index]), (value) => setPosition(index, value)
							}
						/>
						{#if positionHint !== undefined}
							<Hint
								id={positionHintId}
								state={positionHint.state}
							>
								{positionHint.message}
							</Hint>
						{/if}
					</div>
					<div class="flex min-w-0 flex-col gap-1 self-start">
						<NumberField
							label="Speed"
							suffix="mm/s"
							step={0.1}
							state={speedHint?.state}
							aria-describedby={speedHint === undefined ? undefined : speedHintId}
							clearable
							bind:value={() => toField(desiredSpeeds[index]), (value) => setSpeed(index, value)}
						/>
						{#if speedHint !== undefined}
							<Hint
								id={speedHintId}
								state={speedHint.state}
							>
								{speedHint.message}
							</Hint>
						{/if}
					</div>
				</div>
			</div>
		{/each}
	</div>

	<div class="flex flex-col gap-1">
		<span
			id={instanceId}
			class="text-subtle-1 text-xs"
		>
			Quick set
		</span>
		<div
			role="group"
			aria-labelledby={instanceId}
			class="flex flex-wrap gap-2"
		>
			<button
				type="button"
				class="button button-compact"
				onclick={() => {
					targets.resetAll()
				}}
			>
				Set fields to current
			</button>
		</div>
	</div>

	<div class="flex justify-end">
		<HeldBack reason={heldBackReason}>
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
					Execute
				</button>
			{/snippet}
		</HeldBack>
	</div>
</div>
