<script lang="ts">
	import { mdiBookOpenOutline } from '@mdi/js'
	import { ToggleButtons } from '@viamrobotics/prime-controls'
	import { Collapsible, Icon, Progress } from '@viamrobotics/prime-ui'
	import { robotApi } from '@viamrobotics/sdk'
	import ResourceIcon from '#lib/components/ResourceIcon.svelte'
	import DoCommandWidget from '#lib/components/widgets/DoCommand/DoCommand.svelte'
	import GetStatusWidget from '#lib/components/widgets/GetStatus/GetStatus.svelte'
	import { getResourceAPI } from '#lib/get-resource-api.js'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { type NamedResourceStatus, ResourceStatusText } from '#lib/resource.js'
	import WidgetsProvider from '#lib/WidgetsProvider.svelte'

	import { RECIPES } from '../recipes/recipes'

	interface Props {
		partID: string
		resource: NamedResourceStatus
	}

	const { partID, resource }: Props = $props()

	const RECIPE_DOCS_URL = 'https://viamrobotics.github.io/test-widgets/recipes'

	const api = $derived(getResourceAPI(resource.name))
	const entry = $derived(RECIPES.get(api))
	const recipeItems = $derived(
		(entry?.recipes ?? []).map(({ id, label }) => ({ value: id, label }))
	)

	let pickedRecipeId = $state<string>()
	const recipe = $derived(
		entry?.recipes.find(({ id }) => id === pickedRecipeId) ?? entry?.recipes.at(0)
	)
	const isReady = $derived(resource.state === robotApi.ResourceStatus_State.READY)
	const id = $props.id()
</script>

<article
	aria-labelledby="{id}-title"
	class="border-light flex w-full max-w-4xl flex-col border bg-white"
>
	<header class="border-light flex flex-wrap items-center gap-x-3 gap-y-1 border-b px-4 py-3">
		<span
			aria-hidden="true"
			class="text-gray-6 flex"
		>
			<ResourceIcon type={resource.name.type} />
		</span>
		<h1
			id="{id}-title"
			class="text-heading min-w-0 text-base font-semibold wrap-break-word"
		>
			{resource.name.name}
		</h1>
		<span class="text-subtle-2 font-roboto-mono text-xs">{api}</span>
		{#if entry}
			<a
				href="{RECIPE_DOCS_URL}/{entry.slug}/"
				class="text-link focus-ring ml-auto flex items-center gap-1 rounded-sm text-xs underline-offset-2 hover:underline"
			>
				<Icon
					icon={mdiBookOpenOutline}
					size="sm"
					aria-hidden="true"
				/>
				Recipe docs
			</a>
		{/if}
	</header>

	{#if entry && recipe}
		<div class="border-light flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-4 py-2">
			{#if recipeItems.length > 1}
				<ToggleButtons
					aria-label="Recipe"
					items={recipeItems}
					bind:value={() => recipe.id, (next) => (pickedRecipeId = next)}
				/>
			{/if}
			<span class="text-subtle-2 text-xs">
				Renders <span class="font-roboto-mono"
					>src/routes/recipes/{entry.slug}/{recipe.id}.svelte</span
				>, the file the docs print.
			</span>
		</div>
	{/if}

	{#if !isReady}
		<div class="flex h-16 items-center justify-center gap-3">
			<Progress
				label="Resource status"
				class="w-24 shrink-0"
			/>
			<p class="text-heading text-sm">Resource is {ResourceStatusText[resource.state]}...</p>
		</div>
	{:else}
		{#if recipe}
			{#key recipe.id}
				<recipe.component
					{partID}
					resourceName={resource.name.name}
				/>
			{/key}
		{:else}
			<p class="text-subtle-1 px-4 py-3 text-sm">
				No recipe covers <span class="font-roboto-mono">{api}</span>.
			</p>
		{/if}

		{#if api !== ResourceTriplets.MLModel}
			<Collapsible class="border-light border-t">
				<Collapsible.Trigger
					class="bg-light hover:bg-medium text-subtle-1 px-4 py-2 text-xs font-semibold"
				>
					Do command
				</Collapsible.Trigger>
				<Collapsible.Content class="p-2">
					<WidgetsProvider>
						<DoCommandWidget
							{partID}
							resource={resource.name}
						/>
					</WidgetsProvider>
				</Collapsible.Content>
			</Collapsible>
			<Collapsible class="border-light border-t">
				<Collapsible.Trigger
					class="bg-light hover:bg-medium text-subtle-1 px-4 py-2 text-xs font-semibold"
				>
					Get status
				</Collapsible.Trigger>
				<Collapsible.Content class="p-2">
					<WidgetsProvider>
						<GetStatusWidget
							{partID}
							resource={resource.name}
						/>
					</WidgetsProvider>
				</Collapsible.Content>
			</Collapsible>
		{/if}
	{/if}
</article>
