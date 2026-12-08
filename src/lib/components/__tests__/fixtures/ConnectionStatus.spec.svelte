<script lang="ts">
	import type { Overrides } from './connection-status-overrides.ts'

	import ConnectionStatus from '../../ConnectionStatus.svelte'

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
