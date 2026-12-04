<script lang="ts">
	import CopyButton from '#lib/components/CopyButton.svelte'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { sortObjectKeys } from '#lib/sort.js'
	import { truncate } from 'lodash-es'

	interface Props {
		data: Record<string, unknown>
		/** Draws the Copy JSON corner button. A host that draws its own turns this off. */
		showCopy?: boolean
	}

	const { data, showCopy = true }: Props = $props()

	const listId = $props.id()

	const sortedData = $derived(Object.entries(sortObjectKeys(data)))

	const dataJSON = $derived(JSON.stringify(data, null, 2))
</script>

{#if sortedData.length === 0}
	<p class="text-subtle-2 text-xs">No readings</p>
{:else}
	<div class="text-xs">
		{#if showCopy}
			<div class="text-subtle-2 absolute top-1.5 right-1.5">
				<CopyButton
					data={dataJSON}
					ariaLabel="Copy JSON"
				/>
			</div>
		{/if}
		<div class="@container">
			<div class="font-roboto-mono field-grid gap-y-2">
				{#each sortedData as [key, value], index (key)}
					{@const valueString = JSON.stringify(value, null, 2)}
					{@const labelId = `${listId}-${index}`}
					{#if value === null || (typeof value !== 'object' && typeof value !== 'string')}
						<ReadoutRow
							label={key}
							value={valueString}
						/>
					{:else}
						<div class="@3xs:field-row flex flex-col gap-1 @3xs:items-start">
							<span
								id={labelId}
								class="control-label min-w-0 shrink-0 truncate py-1"
								title={key}
							>
								{key}
							</span>
							{#if typeof value === 'object'}
								<div
									role="group"
									aria-labelledby={labelId}
									class="border-light bg-extralight min-w-0 flex-1 border px-3 py-2 wrap-break-word"
								>
									<pre class="whitespace-pre-wrap"><code>{valueString}</code></pre>
								</div>
							{:else if value.startsWith('data:image/')}
								<div
									role="group"
									aria-labelledby={labelId}
									class="min-w-0 flex-1"
								>
									<img
										class="max-h-80 max-w-full"
										src={value}
										alt={key}
									/>
								</div>
							{:else}
								<div
									role="group"
									aria-labelledby={labelId}
									class="text-default min-w-0 flex-1 py-1 wrap-break-word"
								>
									{truncate(valueString, { length: 300 })}
								</div>
							{/if}
						</div>
					{/if}
				{/each}
			</div>
		</div>
	</div>
{/if}
