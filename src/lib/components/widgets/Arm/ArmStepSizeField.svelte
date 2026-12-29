<script lang="ts">
	import { NumberField } from '@viamrobotics/prime-controls'
	import FieldMessage from '#lib/components/FieldMessage.svelte'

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

	// A degree sign sits flush against its number. Every other unit takes a space.
	const range = $derived(`${min} to ${max}${suffix === '°' ? '' : ' '}${suffix}`)
</script>

<FieldMessage
	message={field.isOutOfRange ? `Enter ${range}.` : undefined}
	state={field.state}
>
	{#snippet children(message)}
		<NumberField
			{label}
			{suffix}
			min={field.min}
			max={field.max}
			state={field.state}
			{...message}
			{...field.attributes}
			bind:value={field.getValue, field.setValue}
		/>
	{/snippet}
</FieldMessage>
