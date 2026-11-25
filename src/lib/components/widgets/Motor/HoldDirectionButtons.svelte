<script lang="ts">
	import { mdiArrowUp } from '@mdi/js'
	import { Icon } from '@viamrobotics/prime-ui'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import { pressAndHold } from '#lib/components/press-and-hold.js'

	type Direction = 'forward' | 'backward'

	interface Props {
		/** Fires once when a hold starts. A second button pressed during a hold is ignored. */
		onPress: (direction: Direction) => void
		/** Fires once when the hold that `onPress` started ends. */
		onRelease: () => void
		/**
		 * Why the button not held will not start a hold, as a sentence. `undefined` while it will. The
		 * held button is never held back, so it still reports its release.
		 */
		reason: string | undefined
	}

	const { onPress, onRelease, reason }: Props = $props()

	// Two quick moves can share a page, so the hint id is per instance.
	const instanceId = $props.id()
	const holdHintId = `${instanceId}-hold-hint`

	let heldDirection = $state<Direction | null>(null)

	// The hold hint stays in the description beside a reason, so a held-back button still names how to hold it.
	const describedBy = (reasonId: string | undefined) =>
		reasonId === undefined ? holdHintId : `${holdHintId} ${reasonId}`

	const forwardReason = $derived(heldDirection === 'forward' ? undefined : reason)
	const backwardReason = $derived(heldDirection === 'backward' ? undefined : reason)

	const start = (direction: Direction) => {
		if (heldDirection !== null) {
			return
		}
		if ((direction === 'forward' ? forwardReason : backwardReason) !== undefined) {
			return
		}
		heldDirection = direction
		onPress(direction)
	}

	const stop = (direction: Direction) => {
		if (heldDirection !== direction) {
			return
		}
		heldDirection = null
		onRelease()
	}
</script>

<div class="mt-1 flex flex-wrap items-center gap-2">
	<HeldBack reason={forwardReason}>
		{#snippet children(heldBack)}
			<button
				type="button"
				class={['button button-xs touch-none', heldDirection === 'forward' && 'button-dark']}
				{...heldBack}
				aria-describedby={describedBy(heldBack['aria-describedby'])}
				{@attach pressAndHold({
					onPress: () => {
						start('forward')
					},
					onRelease: () => {
						stop('forward')
					},
				})}
			>
				<Icon
					icon={mdiArrowUp}
					size="sm"
				/>
				Forward
			</button>
		{/snippet}
	</HeldBack>
	<HeldBack reason={backwardReason}>
		{#snippet children(heldBack)}
			<button
				type="button"
				class={['button button-xs touch-none', heldDirection === 'backward' && 'button-dark']}
				{...heldBack}
				aria-describedby={describedBy(heldBack['aria-describedby'])}
				{@attach pressAndHold({
					onPress: () => {
						start('backward')
					},
					onRelease: () => {
						stop('backward')
					},
				})}
			>
				<Icon
					icon={mdiArrowUp}
					size="sm"
					class="rotate-180"
				/>
				Backward
			</button>
		{/snippet}
	</HeldBack>
	<p
		id={holdHintId}
		class="text-subtle-2 ml-auto text-xs"
	>
		Press and hold
	</p>
</div>
