<script lang="ts">
	import type { GuestLayout } from '@viamrobotics/post-message-sdk/host'
	import type { Snippet } from 'svelte'

	import { Progress } from '@viamrobotics/prime-ui'
	import { useRobotClient } from '@viamrobotics/svelte-sdk'

	import { createControlHost } from './create-control-host'
	import { prepareArtifact } from './custom-control'

	interface Props {
		partID: string
		resourceName: string
		html: string
		loading?: Snippet
		onlayout?: (layout: GuestLayout) => void
	}

	const { partID, resourceName, html, loading, onlayout }: Props = $props()

	const controlHost = createControlHost({
		getRobot: () => robot.current,
		getIframe: () => iframe ?? undefined,
		resourceName: () => resourceName,
		onHeight: (px) => {
			hasHeardGuest = true
			height = px
		},
		onLayout: (bounded) => {
			hasHeardGuest = true
			layout = bounded
			onlayout?.(bounded)
		},
	})

	const robot = useRobotClient(() => partID)

	let iframe = $state<HTMLIFrameElement | null>(null)
	let height = $state<number>()
	let layout = $state<GuestLayout>({})
	// Any message from the guest ends loading, since a guest may connect and never report a height.
	let hasHeardGuest = $state(false)

	const srcdoc = $derived(prepareArtifact(html))

	function toPixels(length: number | undefined) {
		return length === undefined ? undefined : `${length}px`
	}

	$effect(() => {
		controlHost.start()
		return controlHost.stop
	})
</script>

<svelte:window
	onmessage={(event) => {
		if (iframe && event.source === iframe.contentWindow) hasHeardGuest = true
	}}
/>

<div class="relative w-full">
	<iframe
		bind:this={iframe}
		title="Custom control for {resourceName}"
		class="block h-40 min-h-px w-full border-0"
		style:height={toPixels(height)}
		style:min-width={toPixels(layout.minWidth)}
		style:min-height={toPixels(layout.minHeight)}
		sandbox="allow-scripts"
		{srcdoc}
	></iframe>

	{#if !hasHeardGuest && height === undefined}
		<div class="bg-extralight absolute inset-0">
			{#if loading}
				{@render loading()}
			{:else}
				<div class="flex h-full items-center p-2">
					<Progress label="Loading" />
				</div>
			{/if}
		</div>
	{/if}
</div>
