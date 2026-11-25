<script lang="ts">
	import type { ComponentProps } from 'svelte'

	import ConnectionStatus from '../../ConnectionStatus.svelte'

	type Overrides = Partial<
		Pick<
			ComponentProps<typeof ConnectionStatus>,
			| 'connecting'
			| 'dialing'
			| 'disconnected'
			| 'disconnecting'
			| 'reconnecting'
			| 'reconnectionFailed'
		>
	>

	interface Props extends Overrides {
		partID: string
	}

	const { partID, ...overrides }: Props = $props()
</script>

<ConnectionStatus
	{partID}
	{...overrides}
>
	{#snippet connected()}
		<div>connected</div>
	{/snippet}
</ConnectionStatus>
