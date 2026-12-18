<!--
@component
Lists the models the chat model service serves, using `listModels`: each model's id, the base model of an adapter, its context length, and what it supports, with the default model marked. It reads once and on Refresh, because the list changes only when an adapter loads or unloads. It is a read, so it joins no conflict group. It takes no config props.
-->
<script lang="ts">
	import { Folder } from '@viamrobotics/prime-controls'
	import { ChatModelClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import { isModelList } from './list-models-response'
	import { modelCapabilities } from './model-capabilities'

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

	const modelsQuery = createResourceQuery(client, 'listModels', () => ({ refetchInterval: false }))

	const models = $derived.by(() => {
		const data: unknown = modelsQuery.data
		return isModelList(data) ? data : []
	})
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="ListModels"
	api={ResourceTriplets.ChatModel}
	queries={[modelsQuery]}
>
	{#if modelsQuery.isSuccess && models.length === 0}
		<p class="text-subtle-2 text-xs">None</p>
	{/if}
	<div class="flex min-w-0 flex-col gap-2">
		{#each models as model (model.id)}
			<Folder title={model.isDefault ? `${model.id} (default)` : model.id}>
				<div class="field-grid min-w-0 gap-y-1">
					{#if model.baseModel !== ''}
						<ReadoutRow
							label="Adapter on"
							value={model.baseModel}
						/>
					{/if}
					<ReadoutRow
						label="Context"
						value={model.contextLength === 0 ? undefined : `${model.contextLength} tokens`}
					/>
					<ReadoutRow
						label="Supports"
						value={modelCapabilities(model)}
					/>
				</div>
			</Folder>
		{/each}
	</div>
</ApiSection>
