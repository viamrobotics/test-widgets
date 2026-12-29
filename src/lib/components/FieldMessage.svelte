<!--
@component
Shows one field's message in a tooltip centered below the field's control, so a message never moves
the layout. The control is everything beside the label, a joined reset button included. A `Slider`
centers it below its number input, the part that can hold an invalid value. An
`error` opens at once when it arrives while the field has focus. A `warn` or an `info` opens only on
hover, focus, or a tap. An open message stays open through a click in the field. Pass the same state
to the field, which draws its border whether or not the tooltip is open.

Spread the snippet's attributes on the field, or pass its `aria-describedby` on to a field that
takes the id another way. A `NumberField` joins its own `hint` and `suffix` to it.

As a direct child of a `field-grid`, it keeps the field's label and control in the grid's columns.
Anywhere else it is a plain block, and `class` sizes it. While a button inside the field that has a
tooltip of its own, such as a reset or a hint, is hovered or focused, the message steps aside.

```svelte
<FieldMessage message={indicator?.message} state={indicator?.state}>
	{#snippet children(field)}
		<NumberField label="Pin" bind:value state={indicator?.state} {...field} />
	{/snippet}
</FieldMessage>
```
-->
<script
	module
	lang="ts"
>
	// `field-row` takes the grid's columns only as the grid's own child, so the box passes them on to the row inside it.
	const GRID_CLASSES = [
		'[.field-grid>&]:grid [.field-grid>&]:grid-cols-subgrid',
		'[.field-grid>&>*]:col-span-full',
		'[.field-grid>&>.field-row]:grid [.field-grid>&>.field-row]:grid-cols-subgrid',
		'[.field-grid>&>.field-row>:last-child]:col-start-2',
	]
</script>

<script lang="ts">
	import type { Snippet } from 'svelte'
	import type { ClassValue } from 'svelte/elements'

	import { type FieldState, FieldStates, Tooltip } from '@viamrobotics/prime-ui'

	import type { FieldMessageAttributes } from './field-message.ts'

	interface Props {
		/** What the field has to say, as a sentence. `undefined` while it has nothing to say. */
		message: string | undefined
		/** How the message behaves. Only `error` opens by itself. Read only while `message` is set. */
		state: FieldState | undefined
		/** Classes added to the box around the field, such as `flex-1` in a flex row. */
		class?: ClassValue
		children: Snippet<[FieldMessageAttributes]>
	}

	const { message, state: fieldState, class: extraClasses, children }: Props = $props()

	const messageId = $props.id()

	let isOpen = $state(false)
	let hiddenCopy = $state<HTMLSpanElement>()
	let isInnerTooltipEngaged = $state(false)

	// Read only by the effect below, which must not run on a change of either.
	let isFieldFocused = false
	let wasError = false

	// Kept from the press, because a click does not say in every browser that a finger made it.
	let isTouchPress = false

	const hasMessage = $derived(message !== undefined)
	const isError = $derived(hasMessage && fieldState === FieldStates.Error)
	const attributes = $derived<FieldMessageAttributes>({
		'aria-describedby': hasMessage ? messageId : undefined,
	})

	// Found on each opening, because a field can redraw its control. With no label beside it, the box is the control.
	const anchor = $derived(isOpen ? findControl(hiddenCopy?.parentElement) : null)

	// A `field-row` holds the label first and the control last.
	function findControl(box: HTMLElement | null | undefined) {
		const control = box?.querySelector<HTMLElement>('.field-row > :last-child')
		// A `Slider` puts its number input after its range, in the same cell.
		const sliderInput = control?.querySelector<HTMLElement>('input[type="range"] + *')
		return sliderInput ?? control ?? null
	}

	function isInInnerTooltip(target: EventTarget | null, box: HTMLElement) {
		const trigger =
			target instanceof Element ? target.closest<HTMLElement>('[data-tooltip-trigger]') : null
		return trigger !== null && trigger !== box && !Object.hasOwn(trigger.dataset, 'disabled')
	}

	function engageInnerTooltip(target: EventTarget | null, box: HTMLElement) {
		isInnerTooltipEngaged = isInInnerTooltip(target, box)
		if (isInnerTooltipEngaged) isOpen = false
	}

	function releaseInnerTooltip() {
		isInnerTooltipEngaged = false
	}

	// The tooltip ignores touch, so a tap opens the message here.
	function openOnTap(target: EventTarget | null, box: HTMLElement) {
		const isTap = isTouchPress
		isTouchPress = false
		if (!isTap || !hasMessage || isInInnerTooltip(target, box)) return
		isOpen = true
	}

	function openForNewError() {
		isInnerTooltipEngaged = false
		isOpen = true
	}

	$effect(() => {
		const isNewError = isError && !wasError
		wasError = isError
		if (!hasMessage) isOpen = false
		else if (isNewError && isFieldFocused) openForNewError()
	})
</script>

<Tooltip
	bind:open={
		() => isOpen,
		(next) => {
			// A hover delay that started on the field can end after the pointer reached an inner button.
			isOpen = next && !isInnerTooltipEngaged
		}
	}
	disabled={!hasMessage || isInnerTooltipEngaged}
	closeOnClick={false}
>
	<Tooltip.Trigger
		class={['block min-w-0', GRID_CLASSES, extraClasses]}
		onfocusin={(event) => {
			engageInnerTooltip(event.target, event.currentTarget)
			isFieldFocused = !isInnerTooltipEngaged
		}}
		onfocusout={() => {
			releaseInnerTooltip()
			isFieldFocused = false
		}}
		onpointerover={(event) => {
			engageInnerTooltip(event.target, event.currentTarget)
		}}
		onpointerleave={releaseInnerTooltip}
		onpointerdown={(event) => {
			isTouchPress = event.pointerType === 'touch'
		}}
		onclick={(event) => {
			openOnTap(event.target, event.currentTarget)
		}}
	>
		{@render children(attributes)}
		{#if hasMessage}
			<!-- Keyed, because a screen reader announces an alert that arrives, not a role added to text already there. -->
			{#key isError}
				<span
					bind:this={hiddenCopy}
					id={messageId}
					class="sr-only"
					role={isError ? 'alert' : undefined}
				>
					{message}
				</span>
			{/key}
		{/if}
	</Tooltip.Trigger>
	<Tooltip.Content
		{anchor}
		side="bottom"
	>
		<!-- The field is always described by the hidden copy. An open tooltip adds its own id to the description, so its text is hidden to be read once. -->
		<span aria-hidden="true">{message}</span>
	</Tooltip.Content>
</Tooltip>
