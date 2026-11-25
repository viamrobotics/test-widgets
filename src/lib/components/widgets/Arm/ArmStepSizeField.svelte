<script lang="ts">
	import { NumberField } from '@viamrobotics/prime-controls'
	import { Hint } from '@viamrobotics/prime-ui'

	import { useRangeField } from './use-range-field.svelte'

	interface Props {
		label: string
		suffix: string
		min: number
		max: number
		/** The step size in use. It is always inside the range. */
		value: number
		/** Called with each typed or stepped size, clamped into the range. */
		onChange: (next: number) => void
	}

	const { label, suffix, min, max, value, onChange }: Props = $props()

	const field = useRangeField({
		get min() {
			return min
		},
		get max() {
			return max
		},
		read: () => value,
		write: (next) => {
			onChange(next)
		},
	})

	const hintId = $props.id()
</script>

<div class="flex flex-col gap-1">
	<NumberField
		{label}
		{suffix}
		min={field.min}
		max={field.max}
		state={field.state}
		aria-describedby={field.isOutOfRange ? hintId : undefined}
		{...field.attributes}
		bind:value={field.getValue, field.setValue}
	/>
	{#if field.isOutOfRange}
		<Hint
			id={hintId}
			state="error"
		>
			{label}: enter {min} to {max}
			{suffix}.
		</Hint>
	{/if}
</div>
