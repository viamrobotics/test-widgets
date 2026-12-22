<script lang="ts">
	import { Progress } from '@viamrobotics/prime-ui'
	import { MachineConnectionEvent } from '@viamrobotics/sdk'
	import { useConnectionStatus, useMachineStatus } from '@viamrobotics/svelte-sdk'
	import { Section } from '#lib/components/Section/index.js'
	import { formatResourceAPI } from '#lib/format-resource-api.js'
	import { formatResourceKey } from '#lib/format-resource-key.js'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { type NamedResourceStatus } from '#lib/resource.js'
	import { showResourceWidget } from '#lib/show-resource-widget.js'

	import ResourceSidebar from '../resources/resource-sidebar.svelte'
	import { sidebarGroups } from '../resources/sidebar-groups'
	import NullState from './null-state.svelte'
	import ResourceCard from './resource-card.svelte'

	interface Props {
		partID: string
		/**
		 * The key of the resource whose card shows. Bindable, so the page can keep it in the URL.
		 * Unset or unknown shows the first resource in the sidebar.
		 */
		selectedKey?: string
	}

	let { partID, selectedKey = $bindable() }: Props = $props()

	const machineStatus = useMachineStatus(() => partID)
	const connectionStatus = useConnectionStatus(() => partID)

	const isLoading = $derived(
		connectionStatus.current !== MachineConnectionEvent.CONNECTED || machineStatus.query.isPending
	)

	const error = $derived(machineStatus.query.error ?? null)

	// The builtin motion service is hidden from generic control views because every machine has
	// one, but the playground still shows its card.
	function isShown({ name }: NamedResourceStatus) {
		return showResourceWidget(name) || formatResourceAPI(name) === ResourceTriplets.Motion
	}

	const resources = $derived(
		(error ? [] : (machineStatus.current?.resources ?? [])).flatMap(
			(resource): NamedResourceStatus[] => {
				const { name } = resource
				if (!name) return []
				const named = { ...resource, name }
				return isShown(named) ? [named] : []
			}
		)
	)

	const selected = $derived(
		resources.find(({ name }) => formatResourceKey(name) === selectedKey) ??
			sidebarGroups(resources)
				.flatMap((group) => group.resources)
				.at(0)
	)

	const shownKey = $derived(selected && formatResourceKey(selected.name))
</script>

<div class="@container flex min-h-0 flex-1 flex-col">
	<div class="flex min-h-0 flex-1 flex-col @xl:flex-row">
		<ResourceSidebar
			{resources}
			{isLoading}
			{error}
			selectedKey={shownKey}
			onselect={(key) => (selectedKey = key)}
		/>
		<main class="flex min-w-0 flex-1 flex-col items-center overflow-y-auto p-2 @xl:p-6">
			{#if isLoading}
				<div class="flex h-10 flex-col items-center justify-center gap-3">
					<p class="text-heading text-sm">Connecting to machine...</p>
					<Progress
						label="Connecting to machine"
						class="w-24 shrink-0"
					/>
				</div>
			{:else if error}
				<Section.Error {error} />
			{:else if selected && shownKey}
				{#key shownKey}
					<ResourceCard
						{partID}
						resource={selected}
					/>
				{/key}
			{:else}
				<NullState />
			{/if}
		</main>
	</div>
</div>
