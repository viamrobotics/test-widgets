<script lang="ts">
	import { Progress } from '@viamrobotics/prime-ui'
	import { type appRobotApi, DiscoveryClient, type JsonValue } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import { Section } from '#lib/components/Section/index.js'

	import type { ComponentPreview, ComponentPreviewSnippet } from './component-preview'

	interface Props {
		partID: string
		resourceName: string
		/** The variant the block's controls select. A new variant loads a new preview. */
		variant: appRobotApi.ComponentConfig
		componentPreview: ComponentPreviewSnippet
	}

	const { partID, resourceName, variant, componentPreview }: Props = $props()

	const client = createResourceClient(
		DiscoveryClient,
		() => partID,
		() => resourceName
	)

	// A query keyed by the variant's attributes, so a pick that changes them loads its own preview.
	const previewQuery = createResourceQuery(
		client,
		'doCommand',
		(): Parameters<DiscoveryClient['doCommand']> => [
			{ command: 'preview', attributes: variant.attributes?.toJson() ?? {} },
		],
		{ refetchInterval: false }
	)

	function previewText(result: JsonValue | undefined): string | undefined {
		if (typeof result !== 'object' || result === null || Array.isArray(result)) return undefined
		const { preview } = result
		return typeof preview === 'string' ? preview : undefined
	}

	const preview = $derived<ComponentPreview>({
		component: variant,
		preview: previewText(previewQuery.data),
		loading: previewQuery.isFetching,
	})
</script>

<div class="relative flex w-full min-w-0 flex-col gap-1">
	<!-- Out of flow, so the preview never moves when the bar comes or goes. -->
	{#if previewQuery.isFetching}
		<div class="absolute inset-x-0 top-0 z-10">
			<Progress label="Loading preview" />
		</div>
	{/if}
	{@render componentPreview(preview)}
	<Section.Error error={previewQuery.error} />
</div>
