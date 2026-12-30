<script lang="ts">
	import { Icon } from '@viamrobotics/prime-ui'
	import HeldBack from '#lib/components/HeldBack.svelte'

	import { openGripperIcon } from './gripper-icons'
	import { GRIPPER_BUSY_REASON } from './gripper-state'

	interface Props {
		/** True while a gripper move is in flight. The button reads disabled and says why. */
		isBusy: boolean
		/** True while this button's own call is in flight. Draws the progress dots. */
		isOpening: boolean
		onopen: () => void
	}

	const { onopen, isBusy, isOpening }: Props = $props()
</script>

<HeldBack reason={isBusy ? GRIPPER_BUSY_REASON : undefined}>
	{#snippet children(heldBack)}
		<button
			class="button button-dark button-compact"
			type="button"
			{...heldBack}
			onclick={() => {
				if (!isBusy) onopen()
			}}
		>
			<!-- The dots take the icon's width, so the button keeps its size while it runs. -->
			{#if isOpening}
				<span
					class="progress-dots w-3.5 justify-center"
					aria-hidden="true"
				></span>
			{:else}
				<Icon
					icon={openGripperIcon}
					size="sm"
				/>
			{/if}
			Open
		</button>
	{/snippet}
</HeldBack>
