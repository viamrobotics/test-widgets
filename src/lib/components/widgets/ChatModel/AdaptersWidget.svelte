<!--
@component
Loads a LoRA adapter with `loadAdapter`, from a local path or a URL the service downloads, and serves it as a model under the name the person gives. Unload removes the named adapter with `unloadAdapter`. Load is held back until a name and a path are entered, and both are held back while a call is in flight. It joins no conflict group. It takes no config props.
-->
<script lang="ts">
	import { TextField } from '@viamrobotics/prime-controls'
	import { ChatModelClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		ChatModelClient,
		() => partID,
		() => resourceName
	)

	const loadMutation = createResourceMutation(client, 'loadAdapter')
	const unloadMutation = createResourceMutation(client, 'unloadAdapter')

	let adapterName = $state('')
	let path = $state('')
	let baseModel = $state('')
	let statusText = $state('')

	const isBusy = $derived(loadMutation.isPending || unloadMutation.isPending)
	const name = $derived(adapterName.trim())

	const loadBlockedReason = $derived.by(() => {
		if (isBusy) return 'Wait for the call in flight to finish.'
		if (name === '') return 'Enter an adapter name.'
		return path.trim() === '' ? 'Enter a path or URL.' : undefined
	})

	const unloadBlockedReason = $derived.by(() => {
		if (isBusy) return 'Wait for the call in flight to finish.'
		return name === '' ? 'Enter the adapter name to unload.' : undefined
	})

	async function load() {
		if (loadBlockedReason !== undefined) return
		statusText = `Loading ${name}`
		try {
			await loadMutation.mutateAsync([name, path.trim(), baseModel.trim()])
			statusText = `Loaded ${name}`
		} catch {
			statusText = ''
		}
	}

	async function unload() {
		if (unloadBlockedReason !== undefined) return
		statusText = `Unloading ${name}`
		try {
			await unloadMutation.mutateAsync([name])
			statusText = `Unloaded ${name}`
		} catch {
			statusText = ''
		}
	}
</script>

<ApiSection
	class="flex-col gap-2"
	method="LoadAdapter"
	api={ResourceTriplets.ChatModel}
	mutations={[loadMutation, unloadMutation]}
>
	<TextField
		bind:value={adapterName}
		label="Name"
		placeholder="me"
		hint="The model id the adapter is served as."
	/>
	<TextField
		bind:value={path}
		label="Path or URL"
		placeholder="/models/adapters/me or https://…"
	/>
	<TextField
		bind:value={baseModel}
		label="Base model"
		placeholder="Default model"
	/>
	<div class="flex items-center gap-2">
		<HeldBack reason={loadBlockedReason}>
			{#snippet children(heldBack)}
				<button
					class="button button-dark button-compact"
					type="button"
					{...heldBack}
					onclick={load}
				>
					Load
				</button>
			{/snippet}
		</HeldBack>
		<HeldBack reason={unloadBlockedReason}>
			{#snippet children(heldBack)}
				<button
					class="button button-dark button-compact"
					type="button"
					{...heldBack}
					onclick={unload}
				>
					Unload
				</button>
			{/snippet}
		</HeldBack>
	</div>
	<StatusLine text={statusText} />
</ApiSection>
