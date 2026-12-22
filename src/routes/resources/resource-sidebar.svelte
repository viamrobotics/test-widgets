<script lang="ts">
	import type { Snippet } from 'svelte'

	import { mdiChevronDown, mdiChevronRight } from '@mdi/js'
	import { TextField } from '@viamrobotics/prime-controls'
	import { Icon, Progress } from '@viamrobotics/prime-ui'
	import { robotApi } from '@viamrobotics/sdk'
	import ResourceIcon from '#lib/components/ResourceIcon.svelte'
	import { Section } from '#lib/components/Section/index.js'
	import { formatResourceKey } from '#lib/format-resource-key.js'
	import { type NamedResourceStatus, ResourceStatusText } from '#lib/resource.js'

	import { sidebarGroups } from './sidebar-groups'

	interface Props {
		resources: NamedResourceStatus[]
		isLoading: boolean
		error: Error | null
		/** The key of the selected resource, from `formatResourceKey`. */
		selectedKey: string | undefined
		onselect: (key: string) => void
		/** Drawn under the selected resource's row, which then shows an expand chevron on every row. */
		selectedContent?: Snippet<[NamedResourceStatus]>
	}

	const { resources, isLoading, error, selectedKey, onselect, selectedContent }: Props = $props()

	const id = $props.id()

	let filter = $state('')

	const groups = $derived(sidebarGroups(resources, filter))
</script>

<nav
	aria-label="Resources"
	class="border-light bg-extralight flex max-h-72 w-full shrink-0 flex-col gap-3 overflow-y-auto border-b py-3 @xl:max-h-none @xl:w-60 @xl:border-r @xl:border-b-0"
>
	<TextField
		bind:value={filter}
		aria-label="Filter resources"
		class="px-3"
		placeholder="Filter resources"
	/>

	{#if isLoading}
		<div class="flex flex-col items-center gap-2 px-3">
			<p class="text-subtle-2 text-sm">Loading resources...</p>
			<Progress
				label="Loading resources"
				class="w-16 shrink-0"
			/>
		</div>
	{:else if error}
		<div class="px-3">
			<Section.Error {error} />
		</div>
	{:else if groups.length === 0}
		<p class="text-subtle-2 px-3 text-sm">
			{resources.length === 0 ? 'No resources on this machine.' : 'No resource matches.'}
		</p>
	{:else}
		{#each groups as group (group.label)}
			<section aria-labelledby="{id}-{group.label}">
				<h2
					id="{id}-{group.label}"
					class="text-subtle-2 px-3 py-1 text-xs font-semibold tracking-wide uppercase"
				>
					{group.label}
				</h2>
				<ul>
					{#each group.resources as resource (formatResourceKey(resource.name))}
						{@const key = formatResourceKey(resource.name)}
						{@const isSelected = key === selectedKey}
						{@const isReady = resource.state === robotApi.ResourceStatus_State.READY}
						<li>
							<button
								class={[
									'focus-ring flex w-full min-w-0 items-center gap-2 px-3 py-1.5 text-left text-sm',
									isSelected
										? 'bg-medium text-heading font-semibold'
										: 'hover:bg-ghost-light active:bg-ghost-medium',
								]}
								type="button"
								aria-current={isSelected ? 'true' : undefined}
								aria-expanded={selectedContent ? isSelected : undefined}
								onclick={() => onselect(key)}
							>
								{#if selectedContent}
									<Icon
										class="text-subtle-2"
										icon={isSelected ? mdiChevronDown : mdiChevronRight}
										size="sm"
										aria-hidden="true"
									/>
								{/if}
								<span
									class="text-gray-6 flex shrink-0"
									aria-hidden="true"
								>
									<ResourceIcon type={resource.name.type} />
								</span>
								<span class="min-w-0 flex-1 truncate">{resource.name.name}</span>
								{#if isReady}
									<span class="text-subtle-2 shrink-0 text-xs font-normal">
										{resource.name.subtype.replaceAll('_', ' ')}
									</span>
								{:else}
									<span
										class="text-warning-dark flex shrink-0 items-center gap-1 text-xs font-normal"
									>
										<span
											class="bg-warning-dark size-1.5 rounded-full"
											aria-hidden="true"
										></span>
										{ResourceStatusText[resource.state]}
									</span>
								{/if}
							</button>
							{#if isSelected && selectedContent}
								{@render selectedContent(resource)}
							{/if}
						</li>
					{/each}
				</ul>
			</section>
		{/each}
	{/if}
</nav>
