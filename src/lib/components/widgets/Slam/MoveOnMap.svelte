<script
	module
	lang="ts"
>
	const BUSY_REASON = 'Wait for the move in flight to finish.'
	const WAITING_FOR_POSITION_REASON = 'Waiting for position'
	const NO_DESTINATION_REASON = 'Enter an end position X and Y first.'
</script>

<script lang="ts">
	import { mdiPlayCircleOutline, mdiStopCircleOutline } from '@mdi/js'
	import { NumberField } from '@viamrobotics/prime-controls'
	import { Icon } from '@viamrobotics/prime-ui'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import StatusLine from '#lib/components/StatusLine.svelte'

	import type { Destination } from './move-on-map'

	interface Props {
		/** True while a MoveOnMap call is in flight. Execute shows in-progress and ignores presses. */
		isMoving: boolean
		/** True until the base's position is read. Execute is held back, since the move keeps its orientation. */
		isWaitingForPosition: boolean
		/** The step in flight or the action that failed, such as "Move on map failed". */
		statusText: string
		/** Whether `statusText` reports a failure. */
		isFailure: boolean
		/** End position X in meters. Bound, because a map click also sets it. */
		x?: number
		/** End position Y in meters. Bound, because a map click also sets it. */
		y?: number
		moveOnMap: (destination: Destination, planDeviationM: number | undefined) => void
		stopPlan: () => void
	}

	let {
		x = $bindable(),
		y = $bindable(),
		moveOnMap,
		stopPlan,
		isMoving,
		isWaitingForPosition,
		statusText,
		isFailure,
	}: Props = $props()

	const endPositionID = $props.id()

	let planDeviationM = $state<number>()

	function finiteOrUndefined(value: number | undefined) {
		return value !== undefined && Number.isFinite(value) ? value : undefined
	}

	// An empty X or Y field is `undefined`, so it holds back Execute.
	const destination = $derived.by((): Destination | undefined => {
		const validX = finiteOrUndefined(x)
		const validY = finiteOrUndefined(y)
		if (validX === undefined || validY === undefined) return undefined
		return { x: validX, y: validY }
	})

	const blockedReason = $derived.by(() => {
		if (isMoving) return BUSY_REASON
		if (isWaitingForPosition) return WAITING_FOR_POSITION_REASON
		return destination === undefined ? NO_DESTINATION_REASON : undefined
	})

	function execute() {
		if (destination && !isMoving && !isWaitingForPosition) {
			moveOnMap(destination, finiteOrUndefined(planDeviationM))
		}
	}
</script>

<div class="flex flex-col gap-2">
	<NumberField
		bind:value={planDeviationM}
		label="Plan deviation"
		suffix="m"
		placeholder="1"
		step={0.01}
		clearable
	/>

	<div
		aria-labelledby={endPositionID}
		class="field-grid gap-y-1"
		role="group"
	>
		<p
			id={endPositionID}
			class="text-subtle-1 text-xs font-semibold"
		>
			End position
		</p>
		<NumberField
			bind:value={x}
			label="X"
			suffix="m"
			step={0.01}
			clearable
		/>
		<NumberField
			bind:value={y}
			label="Y"
			suffix="m"
			step={0.01}
			clearable
		/>
	</div>

	<div class="flex items-center gap-2">
		<div class="min-w-0 flex-1">
			<StatusLine
				text={statusText}
				{isFailure}
			/>
		</div>
		<HeldBack reason={blockedReason}>
			{#snippet children(heldBack)}
				<button
					class="button button-dark button-compact"
					type="button"
					{...heldBack}
					onclick={execute}
				>
					{#if isMoving}
						<span
							class="progress-dots"
							aria-hidden="true"
						></span>
					{:else}
						<Icon icon={mdiPlayCircleOutline} />
					{/if}
					Execute
				</button>
			{/snippet}
		</HeldBack>
		<button
			class="button button-danger button-outline button-compact uppercase"
			type="button"
			onclick={stopPlan}
		>
			<Icon icon={mdiStopCircleOutline} />
			Stop
		</button>
	</div>
</div>
