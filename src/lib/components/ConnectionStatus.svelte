<script lang="ts">
	import type { Snippet } from 'svelte'

	import { Banner, Progress } from '@viamrobotics/prime-ui'
	import { MachineConnectionEvent } from '@viamrobotics/sdk'
	import { useConnectionStatus } from '@viamrobotics/svelte-sdk'

	import Boundary from './Boundary.svelte'

	interface Props {
		partID: string
		connected: Snippet
		dialing?: Snippet
		connecting?: Snippet
		reconnecting?: Snippet
		reconnectionFailed?: Snippet
		disconnecting?: Snippet
		disconnected?: Snippet
	}

	const {
		partID,
		connected,
		dialing,
		connecting,
		reconnecting,
		reconnectionFailed,
		disconnecting,
		disconnected,
	}: Props = $props()

	const connectionStatus = useConnectionStatus(() => partID)

	const views: Record<MachineConnectionEvent, Snippet> = $derived({
		[MachineConnectionEvent.CONNECTED]: connected,
		[MachineConnectionEvent.DIALING]: dialing ?? loader,
		[MachineConnectionEvent.CONNECTING]: connecting ?? loader,
		[MachineConnectionEvent.RECONNECTING]: reconnecting ?? loader,
		[MachineConnectionEvent.RECONNECTION_FAILED]: reconnectionFailed ?? failed,
		[MachineConnectionEvent.DISCONNECTING]: disconnecting ?? loader,
		[MachineConnectionEvent.DISCONNECTED]: disconnected ?? offline,
	})

	const status = $derived(connectionStatus.current ?? MachineConnectionEvent.DISCONNECTED)
	const view = $derived(views[status])
	const isConnected = $derived(status === MachineConnectionEvent.CONNECTED)
</script>

{#snippet loader()}
	<div
		class="bg-extralight text-subtle-2 flex h-full min-h-40 w-full flex-wrap items-center justify-center gap-2 px-4 text-center"
	>
		<Progress
			label="Connection status"
			class="w-24 shrink-0"
		/>
		<div class="capitalize">{connectionStatus.current}...</div>
	</div>
{/snippet}

{#snippet failed()}
	<div
		class="bg-extralight flex h-full min-h-40 w-full items-center justify-center px-4 text-center"
	>
		<!-- The persistent status region below announces it, so the banner stays silent. -->
		<Banner
			variant="danger"
			role={null}
		>
			<Banner.Description>Could not connect to the machine.</Banner.Description>
		</Banner>
	</div>
{/snippet}

{#snippet offline()}
	<div
		class="bg-extralight text-subtle-2 flex h-full min-h-40 w-full items-center justify-center px-4 text-center"
	>
		This machine is offline
	</div>
{/snippet}

{#snippet guarded()}
	{#key status}
		<!-- fallback outer boundary -->
		<Boundary>
			{@render view()}
		</Boundary>
	{/key}
{/snippet}

<!--
	One region outlives every state, so a screen reader hears the change. It holds only the states
	that are not the connected content, which should not be read out as a status.
-->
<div
	class="contents"
	role="status"
>
	{#if !isConnected}
		{@render guarded()}
	{/if}
</div>
{#if isConnected}
	{@render guarded()}
{/if}
