<!--
@component
Wraps a button that can be held back from acting. While `reason` is set, the button reads disabled
and says why: in a tooltip on focus or hover, and in its description for a screen reader. The
description names a hidden copy of the reason while the tooltip is closed. Once the tooltip opens,
it describes the button alone, so the reason is read once. The button keeps focus, since it takes
`aria-disabled` and never `disabled`.

Spread the snippet's attributes on the button. `HeldBack` never blocks input, so the button's click
handler returns early while the reason is set.

Pass `label`, the button's accessible name, for an icon button that shows its name in the same
tooltip while it is not held back.

Buttons only. The tooltip trigger wraps its child in a `<span>`, which takes a field out of its
`field-grid` row. A held-back field takes `aria-disabled` and `aria-describedby` itself.

```svelte
<HeldBack reason={blockedReason}>
	{#snippet children(heldBack)}
		<button type="button" {...heldBack} onclick={execute}>Execute</button>
	{/snippet}
</HeldBack>
```
-->
<script lang="ts">
	import type { Snippet } from 'svelte'

	import { Tooltip } from '@viamrobotics/prime-ui'

	import type { HeldBackAttributes } from './held-back.ts'

	interface Props {
		/** Why the control will not act, as a sentence. `undefined` while it will. */
		reason: string | undefined
		/** The id of an element that already shows the reason. Set, no hidden copy is drawn. */
		reasonId?: string
		/**
		 * The button's accessible name, shown in the tooltip while not held back. It is hidden from
		 * screen readers, which already read the name.
		 */
		label?: string
		children: Snippet<[HeldBackAttributes]>
	}

	const { reason, reasonId: shownReasonId, label, children }: Props = $props()

	const hiddenReasonId = $props.id()

	let isTooltipOpen = $state(false)

	const reasonId = $derived(shownReasonId ?? hiddenReasonId)
	const attributes = $derived<HeldBackAttributes>({
		'aria-disabled': reason === undefined ? undefined : true,
		// An open tooltip names itself in the description, so the reason would be read twice.
		'aria-describedby': reason === undefined || isTooltipOpen ? undefined : reasonId,
	})

	$effect(() => {
		if (reason === undefined && label === undefined) isTooltipOpen = false
	})
</script>

<Tooltip
	bind:open={isTooltipOpen}
	disabled={reason === undefined && label === undefined}
>
	<Tooltip.Trigger class="flex shrink-0">
		{@render children(attributes)}
	</Tooltip.Trigger>
	<Tooltip.Content>
		{#if reason === undefined}
			<span aria-hidden="true">{label}</span>
		{:else}
			{reason}
		{/if}
	</Tooltip.Content>
</Tooltip>
{#if reason !== undefined && shownReasonId === undefined && !isTooltipOpen}
	<!-- The tooltip is not in the page until it opens, so screen readers get the reason here. -->
	<span
		id={reasonId}
		class="sr-only"
	>
		{reason}
	</span>
{/if}
