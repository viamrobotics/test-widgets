<script lang="ts">
	import type { Attachment } from 'svelte/attachments'

	import { Select, ToggleButtons } from '@viamrobotics/prime-controls'
	import { tick } from 'svelte'

	import { choosePositionLayout, type PositionLayout, type PositionWidths } from './position-layout'

	interface Props {
		numPositions: number
		labels: string[]
		currentPosition: number
		onSelect: (position: number) => void
		/** True while a pick is in flight: the radios and the Select are held back. @default false */
		isBusy?: boolean
	}

	const LABEL = 'Position'
	// ToggleButtons renders its items inside one `role="radiogroup"` element, which is the row to measure.
	const TOGGLE_GROUP_SELECTOR = '[role="radiogroup"]'
	const SELECT_TRIGGER_SELECTOR = '[role="combobox"]'
	const ROVING_RADIO_SELECTOR = '[role="radio"][tabindex="0"]'
	const ANY_RADIO_SELECTOR = '[role="radio"]'
	const BUSY_REASON = 'Waiting for the last position change to finish.'

	const { numPositions, labels, currentPosition, onSelect, isBusy = false }: Props = $props()

	// Values are indices, so two positions with the same label stay two options.
	const items = $derived(
		Array.from({ length: numPositions }, (_, index) => ({
			value: String(index),
			label: labels[index] ?? String(index),
		}))
	)

	const selectedValue = $derived(String(currentPosition))

	const heldBackReason = $derived(isBusy ? BUSY_REASON : undefined)

	// The selection follows GetPosition only, so a pick sends SetPosition and leaves the value alone.
	const getSelectedValue = () => selectedValue
	const selectPosition = (next: string | undefined) => {
		if (isBusy || next === undefined || next === '' || next === selectedValue) return
		onSelect(Number(next))
	}

	let layout = $state<PositionLayout>('select')
	let measuredWidths: PositionWidths | undefined
	let availableWidth: number | undefined
	// The control the person sees, without the hidden measuring copy.
	let liveControl = $state<HTMLElement>()

	const focusLiveControl = () => {
		const selector = layout === 'select' ? SELECT_TRIGGER_SELECTOR : ROVING_RADIO_SELECTOR
		const control =
			liveControl?.querySelector(selector) ?? liveControl?.querySelector(ANY_RADIO_SELECTOR)
		if (control instanceof HTMLElement) control.focus()
	}

	const applyLayout = () => {
		if (measuredWidths === undefined || availableWidth === undefined) return
		const next = choosePositionLayout(measuredWidths, availableWidth, layout)
		if (next === layout) return
		// Swapping Select and the toggle group unmounts the control, so a focused one hands focus to the new one.
		const isSwappingControl = (next === 'select') !== (layout === 'select')
		const hadFocus = liveControl?.contains(document.activeElement) ?? false
		layout = next
		if (isSwappingControl && hadFocus) void tick().then(focusLiveControl)
	}

	const observeSize = (node: HTMLElement, onResize: () => void) => {
		const observer = new ResizeObserver(onResize)
		observer.observe(node)
		return () => {
			observer.disconnect()
		}
	}

	// A new item list or a late web font resizes the copy, so its own size is the signal to re-measure.
	const measureProbe: Attachment<HTMLElement> = (probe) =>
		observeSize(probe, () => {
			const group = probe.querySelector(TOGGLE_GROUP_SELECTOR)
			if (!group) return
			measuredWidths = {
				beside: probe.getBoundingClientRect().width,
				under: group.getBoundingClientRect().width,
			}
			applyLayout()
		})

	// Observes a zero-height row, not the root, so a layout swap that changes the root's height
	// cannot trigger a second resize in the same frame, which the browser reports as a loop error.
	const measureRoom: Attachment<HTMLElement> = (rowSizer) =>
		observeSize(rowSizer, () => {
			availableWidth = rowSizer.getBoundingClientRect().width
			applyLayout()
		})

	const positionId = $props.id()
	const reasonId = `${positionId}-reason`
</script>

{#snippet toggleItems(
	itemClass: string,
	reason: string | undefined,
	describedById: string | undefined
)}
	{#each items as item (item.value)}
		<ToggleButtons.Item
			value={item.value}
			class={itemClass}
			aria-disabled={reason === undefined ? undefined : true}
			aria-describedby={reason === undefined ? undefined : describedById}
		>
			{item.label}
		</ToggleButtons.Item>
	{/each}
{/snippet}

<div class="relative min-w-0">
	<div
		{@attach measureRoom}
		class="h-0"
	></div>
	<!-- The unwrapped copy the layout is measured from. Every item is semibold, the widest any selection draws. -->
	<div
		aria-hidden="true"
		class="pointer-events-none invisible absolute top-0 left-0 size-0 overflow-hidden whitespace-nowrap"
	>
		<div
			{@attach measureProbe}
			class="w-max"
		>
			<ToggleButtons
				label={LABEL}
				class="flex-nowrap"
			>
				{@render toggleItems('min-w-6 font-semibold', undefined, undefined)}
			</ToggleButtons>
		</div>
	</div>

	<div
		bind:this={liveControl}
		class="contents"
	>
		{#if layout === 'select'}
			<Select
				{items}
				bind:value={getSelectedValue, selectPosition}
				label={LABEL}
				aria-disabled={heldBackReason === undefined ? undefined : true}
				aria-describedby={heldBackReason === undefined ? undefined : reasonId}
			/>
		{:else}
			<ToggleButtons
				label={LABEL}
				bind:value={getSelectedValue, selectPosition}
				class={layout === 'under' ? 'flex-wrap' : 'flex-nowrap'}
			>
				{@render toggleItems('min-w-6', heldBackReason, reasonId)}
			</ToggleButtons>
		{/if}
		{#if heldBackReason !== undefined}
			<span
				id={reasonId}
				class="sr-only">{heldBackReason}</span
			>
		{/if}
	</div>
</div>
