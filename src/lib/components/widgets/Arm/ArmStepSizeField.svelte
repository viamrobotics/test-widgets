<script lang="ts">
	import { NumberField } from '@viamrobotics/prime-controls'
	import { Hint } from '@viamrobotics/prime-ui'

	import { useRangeField } from './useRangeField.svelte'

	interface Props {
		label: string
		suffix: string
		min: number
		max: number
		/** The step size in use, set to each typed or stepped size clamped into the range. */
		value: number
	}

	let { label, suffix, min, max, value = $bindable() }: Props = $props()

	const hintId = $props.id()

	const field = useRangeField({
		get min() {
			return min
		},
		get max() {
			return max
		},
		read: () => value,
		write: (next) => {
			value = next
		},
	})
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
