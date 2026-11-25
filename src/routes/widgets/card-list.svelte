<script lang="ts">
	import { Progress } from '@viamrobotics/prime-ui'
	import { Section } from '#lib/components/Section/index.js'
	import { getResourceKey } from '#lib/get-resource-key.js'
	import { type NamedResourceStatus } from '#lib/resource.js'

	import CardListItem from './card-list-item.svelte'
	import NullState from './null-state.svelte'

	interface Props {
		partID: string
		isLoading: boolean
		error: Error | undefined
		resources: NamedResourceStatus[]
		urlHash: string
	}

	const { partID, isLoading, error, resources, urlHash }: Props = $props()
</script>

<div class="p-6">
	{#if isLoading}
		<div class="flex h-10 items-center justify-center gap-3">
			<Progress
				label="Connecting to machine"
				class="w-24 shrink-0"
			/>
			<p class="text-heading">Connecting to machine...</p>
		</div>
	{:else if error}
		<Section.Error {error} />
	{:else if resources.length === 0}
		<NullState />
	{:else}
		<ul class="flex flex-col gap-6">
			{#each resources as resource (getResourceKey(resource.name))}
				<CardListItem
					{resource}
					{partID}
					{urlHash}
				/>
			{/each}
		</ul>
	{/if}
</div>
