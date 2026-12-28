<!--
@component
One labeled readout: the label, then the value in a readout box, named by the label for a screen
reader. Rows stacked in a `field-grid` share one label column. A value that is `undefined` reads
as a dash with no unit. A `hint` draws an info button after the label, and the readout is described
by its text.

```svelte
<ReadoutRow label="Sample rate" value={String(sampleRateHz)} suffix="Hz" />
```
-->
<script lang="ts">
	import type { Snippet } from 'svelte'

	import { HintButton } from '@viamrobotics/prime-controls'

	import { MISSING_VALUE } from './missing-value.ts'

	interface Props {
		label: string
		/** `undefined` while there is no value to show. */
		value: string | undefined
		/** The unit, drawn after a value. */
		suffix?: string
		/** What the value means, shown from an info button after the label. */
		hint?: string
		/** Placed after the readout, such as a copy button. */
		children?: Snippet
	}

	const { label, value, suffix, hint, children }: Props = $props()

	const labelId = $props.id()
	const hintId = `${labelId}-hint`
</script>

{#snippet labelText(sizeClass: string)}
	<span
		id={labelId}
		title={label}
		class={['control-label min-w-0 truncate', sizeClass]}
	>
		{label}
	</span>
{/snippet}

<div class="field-row min-w-0">
	{#if hint === undefined}
		{@render labelText('shrink-0')}
	{:else}
		<span class="flex min-w-0 shrink-0 items-center gap-2">
			<!-- The label gives way to the button in a narrow column, so a long one still ends in an ellipsis. -->
			{@render labelText('shrink')}
			<HintButton
				{label}
				{hint}
				descriptionId={hintId}
			/>
		</span>
	{/if}
	<span class="flex min-w-0 flex-1 items-center gap-2">
		<span
			aria-describedby={hint === undefined ? undefined : hintId}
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
