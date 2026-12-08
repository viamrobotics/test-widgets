<!--
@component
One axis of a read-only vector: the axis label inside the box at its left, the value, then the unit
at the right edge, as a prime-controls `Point` field with an inset label draws it. A value that is
`undefined` reads as a dash with no unit.

```svelte
<AxisReadout label="X" value="1.20" suffix="m/s" />
```
-->
<script lang="ts">
	import { MISSING_VALUE } from './missing-value.ts'

	interface Props {
		label: string
		/** `undefined` while there is no value to show. */
		value: string | undefined
		/** The unit, drawn at the right edge after a value. */
		suffix?: string
	}

	const { label, value, suffix }: Props = $props()

	const labelId = $props.id()
</script>

<span class="readout font-roboto-mono">
	<!-- A row inside the box, since `readout` turns into a row only around a direct `readout-suffix`. -->
	<span class="flex min-w-0 items-baseline gap-1">
		<span
			id={labelId}
			class="control-label font-public-sans shrink-0"
		>
			{label}
		</span>
		<span
			aria-labelledby={labelId}
			class="flex min-w-0 flex-1 items-baseline gap-1"
			role="group"
		>
			<span class="readout-value">{value ?? MISSING_VALUE}</span>
			{#if suffix !== undefined && value !== undefined}
				<span class="readout-suffix">{suffix}</span>
			{/if}
		</span>
	</span>
</span>
