<script
	module
	lang="ts"
>
	const GROUPS = [
		{ kind: 'control', label: 'Controls' },
		{ kind: 'api', label: 'Methods' },
	] as const
</script>

<script lang="ts">
	import type { PaneNode } from '@viamrobotics/prime-panes'
	import type { ResourceName } from '@viamrobotics/sdk'

	import { type ResourcePane, resourcePanes } from './resource-pane'

	interface Props {
		resource: ResourceName
		/** The ids of the panes the layout holds, shown or not. */
		openPaneIds: ReadonlySet<string>
		/** The id of the pane picked last, while the layout shows it. */
		shownPaneId: string | undefined
		onpick: (pane: PaneNode<ResourcePane>) => void
	}

	const { resource, openPaneIds, shownPaneId, onpick }: Props = $props()

	const id = $props.id()

	const panes = $derived(resourcePanes(resource))
	const groups = $derived(collectGroups(panes))

	function collectGroups(allPanes: typeof panes) {
		const result: { label: string; panes: typeof panes }[] = []
		for (const { kind, label } of GROUPS) {
			const grouped = allPanes.filter(({ data }) => data.kind === kind)
			if (grouped.length > 0) result.push({ label, panes: grouped })
		}
		return result
	}
</script>

<div
	aria-label="{resource.name} widgets"
	class="flex flex-col gap-1 pt-1 pb-2"
	role="group"
>
	<span
		id="{id}-open"
		class="sr-only"
	>
		Open in the layout
	</span>
	{#each groups as group (group.label)}
		<h3
			id="{id}-{group.label}"
			class="text-subtle-2 pt-1 pr-3 pl-9 text-xs font-semibold tracking-wide uppercase"
		>
			{group.label}
		</h3>
		<ul aria-labelledby="{id}-{group.label}">
			{#each group.panes as pane (pane.id)}
				{@const isOpen = openPaneIds.has(pane.id)}
				{@const isShown = pane.id === shownPaneId}
				<li>
					<button
						class={[
							'focus-ring font-roboto-mono flex w-full min-w-0 items-center gap-2 py-1 pr-3 pl-9 text-left text-xs',
							isShown
								? 'bg-info-light text-heading'
								: 'hover:bg-ghost-light active:bg-ghost-medium',
						]}
						type="button"
						aria-current={isShown ? 'true' : undefined}
						aria-describedby={isOpen ? `${id}-open` : undefined}
						data-pane-row={pane.id}
						onclick={() => onpick(pane)}
					>
						<span class="min-w-0 flex-1 truncate">{pane.data.title}</span>
						{#if isOpen}
							<span
								class="bg-info-dark size-1.5 shrink-0 rounded-full"
								aria-hidden="true"
							></span>
						{/if}
					</button>
				</li>
			{/each}
		</ul>
	{/each}
</div>
