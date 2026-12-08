<!--
@component
One labeled readout: the label, then the value in a readout box, named by the label for a screen
reader. Rows stacked in a `field-grid` share one label column. A value that is `undefined` reads
as a dash with no unit.

```svelte
<ReadoutRow label="Sample rate" value={String(sampleRateHz)} suffix="Hz" />
```
-->
<script lang="ts">
	import type { Snippet } from 'svelte'

	import { MISSING_VALUE } from './missing-value.ts'

	interface Props {
		label: string
		/** `undefined` while there is no value to show. */
		value: string | undefined
		/** The unit, drawn after a value. */
		suffix?: string
		/** Placed after the readout, such as a copy button. */
		children?: Snippet
	}

	const { label, value, suffix, children }: Props = $props()

	const labelId = $props.id()
</script>

<div class="field-row min-w-0">
	<span
		id={labelId}
		title={label}
		class="control-label min-w-0 shrink-0 truncate"
	>
		{label}
	</span>
	<span class="flex min-w-0 flex-1 items-center gap-2">
		<span
			aria-labelledby={labelId}
			class="readout font-roboto-mono min-w-0 truncate"
			role="group"
		>
			<span class="readout-value">{value ?? MISSING_VALUE}</span>
			{#if suffix !== undefined && value !== undefined}
				<span class="readout-suffix">{suffix}</span>
			{/if}
		</span>
		{@render children?.()}
	</span>
</div>
