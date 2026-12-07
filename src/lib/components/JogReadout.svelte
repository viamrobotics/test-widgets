<script
	lang="ts"
	module
>
	import type { JogMoveStatus } from './jog-move'

	// The idle value draws as a readout. A move keeps the box and takes its status colors, so it never shifts.
	const IDLE_CLASSES = 'border-transparent bg-gray-1 text-default'
	const STATUS_CLASSES: Record<JogMoveStatus, string> = {
		queuing: 'border-medium bg-light text-default',
		sending: 'border-pending-medium bg-pending-light text-pending-dark',
		sent: 'border-success-medium bg-success-light text-success-dark',
		failed: 'border-danger-medium bg-danger-light text-danger-dark',
	}
</script>

<script lang="ts">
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
	}

	const { value, formatValue, unit, move }: Props = $props()

	const shown = $derived(move === undefined ? value : move.target)
</script>

<span
	class={[
		'font-roboto-mono flex min-w-0 flex-1 items-baseline gap-1 rounded-sm border px-2 py-1 text-xs tabular-nums',
		move === undefined ? IDLE_CLASSES : STATUS_CLASSES[move.status],
	]}
	aria-hidden={move === undefined ? undefined : 'true'}
	data-testid={move === undefined ? undefined : 'jog-move'}
>
	<span class="min-w-0 flex-1 truncate">
		{shown === undefined ? MISSING_VALUE : formatValue(shown)}
	</span>
	{#if move?.status === 'sending'}<span
			class="progress-dots shrink-0 self-center"
		></span>{/if}{#if shown !== undefined}<span
			class={['shrink-0', { 'text-subtle-2': move === undefined }]}
		>
			{unit}
		</span>{/if}
</span>
