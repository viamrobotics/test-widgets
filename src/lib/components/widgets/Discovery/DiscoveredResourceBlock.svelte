<script
	module
	lang="ts"
>
	const JSON_INDENT = 2
</script>

<script lang="ts">
	import type { appRobotApi, JsonValue } from '@viamrobotics/sdk'
	import type { Snippet } from 'svelte'

	import { mdiContentCopy, mdiPlus } from '@mdi/js'
	import { Panel } from '@viamrobotics/prime-controls'
	import { Icon } from '@viamrobotics/prime-ui'

	import type { DiscoveredResource } from './group-discoveries'

	import { fieldLabel } from './field-label'
	import { fieldValueLabel } from './field-value-label'
	import { pickVariant } from './pick-variant'
	import { transformComponentConfig } from './transform-component-config'
	import { variantAttributes, variantFields } from './variant-fields'
	import VariantFieldSelect from './VariantFieldSelect.svelte'

	interface Props {
		resource: DiscoveredResource
		/** Index into `resource.variants` of the variant the controls select. Bind it to follow the picks. */
		selectedIndex: number
		/** Writes text to the clipboard. The control reports a failure to its indicator. */
		oncopy: (text: string) => void
		/** The host's preview of the selected variant, under the API and model. */
		preview?: Snippet<[appRobotApi.ComponentConfig]> | undefined
		/** A handler for adding a component to the robot. Without it the block offers only the copies. */
		onaddcomponent?: ((component: appRobotApi.ComponentConfig) => void) | undefined
	}

	let { resource, selectedIndex = $bindable(), oncopy, onaddcomponent, preview }: Props = $props()

	const titleId = $props.id()

	const variant = $derived(resource.variants[selectedIndex] ?? resource.variants[0])
	const selectedAttributes = $derived<Record<string, JsonValue>>(
		variant === undefined ? {} : variantAttributes(variant)
	)

	const hasVariants = $derived(resource.variants.length > 1)

	const sortedFields = $derived(
		variantFields(resource).toSorted((first, second) => first.key.localeCompare(second.key))
	)

	const controlFields = $derived(sortedFields.filter((field) => field.isControl))
	const fixedFields = $derived(sortedFields.filter((field) => !field.isControl))

	function pick(key: string, value: JsonValue | undefined) {
		selectedIndex = pickVariant(resource, selectedIndex, key, value)
	}

	function addToConfig() {
		if (variant === undefined) return
		onaddcomponent?.(transformComponentConfig(variant))
	}

	function copyResource() {
		if (variant === undefined) return
		oncopy(JSON.stringify(transformComponentConfig(variant).toJson(), null, JSON_INDENT))
	}

	function copyAttributes() {
		oncopy(JSON.stringify(variant?.attributes?.toJson() ?? {}, null, JSON_INDENT))
	}
</script>

{#snippet readout(label: string, text: string)}
	<div
		aria-label={label}
		class="field-row min-w-0"
		role="group"
	>
		<span
			title={label}
			class="control-label min-w-0 shrink-0 truncate"
		>
			{label}
		</span>
		<span class="readout font-roboto-mono min-w-0 flex-1">
			<span
				title={text}
				class="readout-value truncate"
			>
				{text}
			</span>
		</span>
	</div>
{/snippet}

<Panel
	aria-labelledby={titleId}
	class="min-w-0 gap-2"
>
	<div class="flex min-w-0 items-center gap-2">
		<h4
			id={titleId}
			title={resource.name}
			class="min-w-0 flex-1 truncate text-xs font-semibold"
		>
			{resource.name}
		</h4>
		{#if hasVariants}
			<span class="badge badge-neutral shrink-0">{resource.variants.length} variants</span>
		{/if}
	</div>

	<div class="flex flex-col gap-0.5">
		<span class="text-subtle-1 font-roboto-mono text-xs wrap-anywhere">{resource.api}</span>
		<span class="text-subtle-1 font-roboto-mono text-xs wrap-anywhere">{resource.model}</span>
	</div>

	{#if preview && variant}
		{@render preview(variant)}
	{/if}

	{#each controlFields as field (field.key)}
		<VariantFieldSelect
			{field}
			bind:value={
				() => selectedAttributes[field.key],
				(value) => {
					pick(field.key, value)
				}
			}
		/>
	{/each}

	{#if hasVariants && variant}
		{@render readout('name', variant.name)}
	{/if}

	{#each fixedFields as field (field.key)}
		{@render readout(fieldLabel(field.key), fieldValueLabel(field.values[0]))}
	{/each}

	<div class="mt-1 flex flex-col items-start gap-2">
		{#if onaddcomponent}
			<button
				class="button button-dark button-compact"
				type="button"
				onclick={addToConfig}
			>
				<Icon icon={mdiPlus} />
				Add to config
			</button>
		{/if}
		<div class="flex flex-wrap gap-2">
			<button
				class="button button-compact"
				type="button"
				onclick={copyResource}
			>
				<Icon icon={mdiContentCopy} />
				Copy resource
			</button>
			<button
				class="button button-compact"
				type="button"
				onclick={copyAttributes}
			>
				<Icon icon={mdiContentCopy} />
				Copy attributes
			</button>
		</div>
	</div>
</Panel>
