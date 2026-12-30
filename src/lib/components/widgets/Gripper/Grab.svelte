<script lang="ts">
	import { Icon } from '@viamrobotics/prime-ui'
	import HeldBack from '#lib/components/HeldBack.svelte'

	import { closedGripperIcon } from './gripper-icons'
	import { GRIPPER_BUSY_REASON } from './gripper-state'

	interface Props {
		/** True while a gripper move is in flight. The button reads disabled and says why. */
		isBusy: boolean
		/** True while this button's own call is in flight. Draws the progress dots. */
		isGrabbing: boolean
		ongrab: () => void
	}

	const { ongrab, isBusy, isGrabbing }: Props = $props()
</script>

<HeldBack reason={isBusy ? GRIPPER_BUSY_REASON : undefined}>
	{#snippet children(heldBack)}
		<button
			class="button button-dark button-compact"
			type="button"
			{...heldBack}
			onclick={() => {
				if (!isBusy) ongrab()
			}}
		>
			<!-- The dots take the icon's width, so the button keeps its size while it runs. -->
			{#if isGrabbing}
				<span
					class="progress-dots w-3.5 justify-center"
					aria-hidden="true"
				></span>
			{:else}
				<Icon
					icon={closedGripperIcon}
					size="sm"
				/>
			{/if}
			Grab
		</button>
	{/snippet}
</HeldBack>
