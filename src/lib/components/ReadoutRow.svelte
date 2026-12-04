<!--
@component
One labelled readout: the label, then the value in a readout box, named by the label for a screen
reader. Rows stacked in a `field-grid` share one label column. A value that is `undefined` reads
as a dash with no unit.

```svelte
<ReadoutRow label="Sample rate" value={String(sampleRateHz)} suffix="Hz" />
```
-->
<script lang="ts">
	import type { Snippet } from 'svelte'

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

	const MISSING_VALUE = '-'

	const labelId = $props.id()
</script>

<div class="field-row min-w-0">
	<span
		id={labelId}
		class="control-label min-w-0 shrink-0 truncate"
		title={label}
	>
		{label}
	</span>
	<span class="flex min-w-0 flex-1 items-center gap-2">
		<span
			role="group"
			aria-labelledby={labelId}
			class="readout font-roboto-mono min-w-0 truncate"
		>
			<span class="readout-value">{value ?? MISSING_VALUE}</span>
			{#if suffix !== undefined && value !== undefined}
				<span class="readout-suffix">{suffix}</span>
			{/if}
		</span>
		{@render children?.()}
	</span>
</div>
