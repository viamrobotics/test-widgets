<!--
@component
One labeled support readout: the label, in the shared label column of a `field-grid`, then a status dot and "Supported" or
"Not supported" in a readout box, named by the label for a screen reader. An `undefined` state
reads as a dash with no dot. The dot is hidden from a screen reader, since the text beside it
says the same.

```svelte
<SupportRow label="Position" isSupported={properties.positionSupported} />
```
-->
<script lang="ts">
	import { StatusDot } from '@viamrobotics/prime-ui'

	import { MISSING_VALUE } from './missing-value.ts'

	interface Props {
		label: string
		/** `undefined` while the support is not known. */
		isSupported: boolean | undefined
	}

	const { label, isSupported }: Props = $props()

	const labelId = $props.id()

	const supportText = $derived.by(() => {
		if (isSupported === undefined) return MISSING_VALUE
		return isSupported ? 'Supported' : 'Not supported'
	})
</script>

<div class="field-row min-w-0">
	<span
		id={labelId}
		title={label}
		class="control-label min-w-0 shrink-0 truncate"
	>
		{label}
	</span>
	<span
		aria-labelledby={labelId}
		class="readout font-roboto-mono inline-flex items-center gap-2"
		role="group"
	>
		{#if isSupported !== undefined}
			<StatusDot
				label={supportText}
				state={isSupported ? 'success' : 'disabled'}
				aria-hidden="true"
			/>
		{/if}
		<span class="readout-value">{supportText}</span>
	</span>
</div>
