<!--
@component
One labelled support readout: the label, in the shared label column of a `field-grid`, then a status dot and "Supported" or
"Not supported" in a readout box, named by the label for a screen reader. An `undefined` state
reads as a dash with no dot. The dot is hidden from a screen reader, since the text beside it
says the same.

```svelte
<SupportRow label="Position" isSupported={properties.positionSupported} />
```
-->
<script lang="ts">
	import { StatusDot } from '@viamrobotics/prime-ui'

	interface Props {
		label: string
		/** `undefined` while the support is not known. */
		isSupported: boolean | undefined
	}

	const { label, isSupported }: Props = $props()

	const MISSING_VALUE = '-'

	const labelId = $props.id()

	const supportText = $derived.by(() => {
		if (isSupported === undefined) return MISSING_VALUE
		return isSupported ? 'Supported' : 'Not supported'
	})
</script>

<div class="field-row min-w-0">
	<span
		id={labelId}
		class="control-label min-w-0 shrink-0 truncate"
		title={label}>{label}</span
	>
	<span
		role="group"
		aria-labelledby={labelId}
		class="readout font-roboto-mono inline-flex items-center gap-2"
	>
		{#if isSupported !== undefined}
			<StatusDot
				state={isSupported ? 'success' : 'disabled'}
				label={supportText}
				aria-hidden="true"
			/>
		{/if}
		<span class="readout-value">{supportText}</span>
	</span>
</div>
