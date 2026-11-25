<script lang="ts">
	import HeldBack from '#lib/components/HeldBack.svelte'

	interface Props {
		onOpen: () => void
		/** True while a gripper move is in flight. The button reads disabled and says why. */
		isBusy: boolean
	}

	const BUSY_REASON = 'Wait for the gripper to finish moving.'

	const { onOpen, isBusy }: Props = $props()
</script>

<HeldBack reason={isBusy ? BUSY_REASON : undefined}>
	{#snippet children(heldBack)}
		<button
			type="button"
			class="button button-dark button-compact"
			{...heldBack}
			onclick={() => {
				if (!isBusy) onOpen()
			}}
		>
			Open
		</button>
	{/snippet}
</HeldBack>
