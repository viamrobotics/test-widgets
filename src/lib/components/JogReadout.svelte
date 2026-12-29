<script
	lang="ts"
	module
>
	import type { JogMoveStatus } from './jog-move'

	const STATUS_CLASSES: Record<JogMoveStatus, string> = {
		queuing: 'readout-queued',
		sending: 'readout-pending',
		sent: 'readout-success',
		failed: 'readout-danger',
	}
</script>

<script lang="ts">
	import { Tooltip } from '@viamrobotics/prime-ui'

	import type { JogMove } from './jog-move'

	import { MISSING_VALUE } from './missing-value'

	interface Props {
		/** The live value. Shows a placeholder while undefined. */
		value: number | undefined
		unit: string
		/** Shows its target in place of the value while it runs and for a moment after it settles. */
		move: JogMove | undefined
		/** Formats the live value and a move's target alike, so both draw the same way. */
		formatValue: (value: number) => string
		/**
		 * What is wrong with the live value, as a sentence. It draws a warning border and shows in a
		 * tooltip below the value on hover. A move draws in place of both. The tooltip text is hidden
		 * from screen readers, so the caller describes its controls with a copy.
		 */
		warning?: string
		/**
		 * Why the last move was not sent, as a sentence. It draws the warning's border and opens the
		 * tooltip by itself, in place of the warning.
		 */
		notice?: string
		/** True while an enabled control beside the value has focus, which opens the warning. */
		isStepperFocused?: boolean
	}

	const {
		value,
		formatValue,
		unit,
		move,
		warning,
		notice,
		isStepperFocused = false,
	}: Props = $props()

	const message = $derived(notice ?? warning)

	// Hover, Escape, and a notice write over this until the focus changes again.
	let isMessageOpen = $derived(isStepperFocused)

	const shown = $derived(move === undefined ? value : move.target)

	const stateClass = $derived.by(() => {
		if (move !== undefined) {
			return STATUS_CLASSES[move.status]
		}

		return message === undefined ? undefined : 'readout-warning'
	})

	// An effect, because a tooltip that is already open when it mounts has no trigger to sit below.
	$effect(() => {
		if (notice === undefined) return undefined
		isMessageOpen = true
		return () => {
			isMessageOpen = isStepperFocused
		}
	})
</script>

{#snippet box()}
	<span
		class={['readout font-roboto-mono tabular-nums', stateClass]}
		aria-hidden={move === undefined ? undefined : 'true'}
		data-testid={move === undefined ? undefined : 'jog-move'}
	>
		<span class="readout-value">
			{shown === undefined ? MISSING_VALUE : formatValue(shown)}
		</span>
		{#if move?.status === 'sending'}<span
				class="progress-dots shrink-0 self-center"
			></span>{/if}{#if shown !== undefined}<span class="readout-suffix">
				{unit}
			</span>{/if}
	</span>
{/snippet}

{#if message === undefined}
	{@render box()}
{:else}
	<Tooltip
		bind:open={() => isMessageOpen && move === undefined, (next) => (isMessageOpen = next)}
		disabled={move !== undefined}
	>
		<Tooltip.Trigger class="flex min-w-0 flex-1">
			{@render box()}
		</Tooltip.Trigger>
		<Tooltip.Content side="bottom">
			<span aria-hidden="true">{message}</span>
		</Tooltip.Content>
	</Tooltip>
{/if}
