<script lang="ts">
	import { Icon } from '@viamrobotics/prime-ui'
	import HeldBack from '#lib/components/HeldBack.svelte'

	import { openGripperIcon } from './gripper-icons'
	import { GRIPPER_BUSY_REASON } from './gripper-state'

	interface Props {
		/** True while a gripper move is in flight. The button reads disabled and says why. */
		isBusy: boolean
		onopen: () => void
	}

	const { onopen, isBusy }: Props = $props()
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
			<Icon
				icon={openGripperIcon}
				size="sm"
			/>
			Open
		</button>
	{/snippet}
</HeldBack>
