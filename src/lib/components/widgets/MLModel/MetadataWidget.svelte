<!--
@component
Shows the ML model service's name, type, and description with the data type, shape, and description of each input and output tensor, using `metadata`. It reads once, because a model's metadata does not change while it runs. It is a read, so it joins no conflict group. It takes no config props.
-->
<script
	lang="ts"
	module
>
	const LABEL_TYPE_TENSOR_VALUE = 1
	const LABEL_TYPE_TENSOR_AXIS = 2
</script>

<script lang="ts">
	import type { Metadata, TensorInfo } from '@viamrobotics/sdk'

	import { Folder } from '@viamrobotics/prime-controls'
	import { MLModelClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { MISSING_VALUE } from '#lib/components/missing-value.js'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import type { MetadataRow } from './metadata-row'

	import { isMetadataResponse } from './metadata-response'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const idPrefix = $props.id()

	const client = createResourceClient(
		// @ts-expect-error No resource type overlap
		MLModelClient,
		() => partID,
		() => resourceName
	)

	// A model's metadata does not change while it runs, so it is read once.
	// @ts-expect-error No resource overlap
	const metadataQuery = createResourceQuery(client, 'metadata', () => ({ refetchInterval: false }))

	const metadata = $derived.by((): Metadata | undefined => {
		const data: unknown = metadataQuery.data
		return isMetadataResponse(data) ? data.metadata : undefined
	})

	function textOrMissing(text: string | undefined): string | undefined {
		return text === '' ? undefined : text
	}

	function shapeText(shape: number[]): string | undefined {
		return shape.length === 0 ? undefined : shape.join(' × ')
	}

	function labelTypeText(labelType: number): string {
		switch (labelType) {
			case LABEL_TYPE_TENSOR_VALUE: {
				return 'Tensor value'
			}
			case LABEL_TYPE_TENSOR_AXIS: {
				return 'Tensor axis'
			}
			default: {
				return 'Unspecified'
			}
		}
	}

	function tensorTitle(tensor: TensorInfo, kind: string, index: number): string {
		return tensor.name === '' ? `${kind} ${index + 1}` : tensor.name
	}

	const modelRows = $derived<MetadataRow[]>([
		{ label: 'Name', value: textOrMissing(metadata?.name) },
		{ label: 'Type', value: textOrMissing(metadata?.type) },
		{ label: 'Description', value: textOrMissing(metadata?.description), doesWrap: true },
	])

	function tensorRows(tensor: TensorInfo): MetadataRow[] {
		return [
			{ label: 'Data type', value: textOrMissing(tensor.dataType) },
			{ label: 'Shape', value: shapeText(tensor.shape) },
			{ label: 'Description', value: textOrMissing(tensor.description), doesWrap: true },
		]
	}

	// A failed read says nothing about the tensors, so it draws no group, and no "None" either.
	const groups = $derived(
		metadataQuery.isError
			? []
			: [
					{ label: 'Inputs', kind: 'Input', tensors: metadata?.inputInfo ?? [] },
					{ label: 'Outputs', kind: 'Output', tensors: metadata?.outputInfo ?? [] },
				]
	)
</script>

{#snippet readout(row: MetadataRow, idPrefix: string)}
	{#if row.doesWrap}
		{@const labelId = `${idPrefix}-label`}
		<div class="field-row min-w-0 items-start">
			<span
				id={labelId}
				class="control-label min-w-0 shrink-0 truncate"
			>
				{row.label}
			</span>
			<span
				aria-labelledby={labelId}
				class="readout font-roboto-mono min-w-0"
				role="group"
			>
				<span class="readout-value wrap-anywhere whitespace-normal">
					{row.value ?? MISSING_VALUE}
				</span>
			</span>
		</div>
	{:else}
		<ReadoutRow
			label={row.label}
			value={row.value}
		/>
	{/if}
{/snippet}

<ApiSection
	class="grow flex-col gap-2"
	method="Metadata"
	api={ResourceTriplets.MLModel}
	queries={[metadataQuery]}
>
	<div class="field-grid min-w-0 gap-y-1">
		{#each modelRows as row (row.label)}
			{@render readout(row, `${idPrefix}-model-${row.label}`)}
		{/each}
	</div>

	{#each groups as group (group.label)}
		<h4 class="text-xs font-semibold">{group.label}</h4>
		{#if metadataQuery.isSuccess && group.tensors.length === 0}
			<p class="text-subtle-2 text-xs">None</p>
		{/if}
		<div class="flex min-w-0 flex-col gap-2">
			{#each group.tensors as tensor, index (index)}
				<Folder title={tensorTitle(tensor, group.kind, index)}>
					<div class="field-grid min-w-0 gap-y-1">
						{#each tensorRows(tensor) as row (row.label)}
							{@render readout(row, `${idPrefix}-${group.kind}-${index}-${row.label}`)}
						{/each}
						{#each tensor.associatedFiles as file, fileIndex (fileIndex)}
							<p class="text-subtle-2 text-xs wrap-anywhere">
								{file.name}
								· {labelTypeText(file.labelType)}
							</p>
						{/each}
					</div>
				</Folder>
			{/each}
		</div>
	{/each}
</ApiSection>
