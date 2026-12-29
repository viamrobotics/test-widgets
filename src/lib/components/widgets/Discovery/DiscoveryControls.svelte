<!--
@component
Lists the configs the discovery service found, using `discoverResources`, grouped by name with a picker for the variants of one resource. It reads on demand: the refresh row starts paused with Resume and Refresh buttons, and offers the rate picker once resumed. Each result has buttons to copy its resource config or its attributes. Once there are results, Copy all configs on the refresh row copies the chosen variant's config of every result as one JSON array. It is a read, so it joins no conflict group. It takes `onaddcomponent`, which adds an Add to config button that receives the chosen config, and `componentPreview`, a snippet that draws a preview of the chosen variant. The preview needs the service to implement a `preview` DoCommand.
-->
<script lang="ts">
	import { appRobotApi, DiscoveryClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ConnectionStatus from '#lib/components/ConnectionStatus.svelte'
	import ControlSection from '#lib/components/ControlSection.svelte'
	import CopyButton from '#lib/components/CopyButton.svelte'
	import {
		createRefetchIntervalStore,
		RefetchIntervals,
	} from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { Section, useSectionErrors } from '#lib/components/Section/index.js'
	import { SvelteMap } from 'svelte/reactivity'

	import type { ComponentPreviewSnippet } from './component-preview'

	import ComponentPreviewFrame from './ComponentPreviewFrame.svelte'
	import DiscoveredResourceBlock from './DiscoveredResourceBlock.svelte'
	import { type DiscoveredResource, groupDiscoveries } from './group-discoveries'
	import { formatJson, toResourceJson } from './serialize-config'

	interface Props {
		partID: string
		resourceName: string
		/** A snippet for creating component previews. Requires a `preview` DoCommand to be implemented. */
		componentPreview?: ComponentPreviewSnippet
		/** Runs with the chosen variant's config when Add to config is pressed. Set, each result draws that button. */
		onaddcomponent?: ((component: appRobotApi.ComponentConfig) => void) | undefined
	}

	const { partID, resourceName, onaddcomponent, componentPreview }: Props = $props()

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'discovery/discoverResources',
		RefetchIntervals.MANUAL
	)

	const client = createResourceClient(
		DiscoveryClient,
		() => partID,
		() => resourceName
	)

	const discoveryQuery = createResourceQuery(client, 'discoverResources', () => ({
		refetchInterval: refetchInterval.current,
	}))

	// The picked variant's name per block key. A result without that variant falls back to the first.
	const pickedVariants = new SvelteMap<string, string>()

	const sectionErrors = useSectionErrors(() => ({
		queries: [discoveryQuery],
		mutations: [{ error: copyError }],
	}))

	let copyError = $state<Error | null>(null)

	const resources = $derived(groupDiscoveries(discoveryQuery.data ?? []))

	// Two models can each yield a resource of one name, so a block is known by its API and model too.
	// The count sets apart results that repeat all three.
	const keyedResources = $derived.by(() => {
		const seen = new Map<string, number>()
		return resources.map((resource) => {
			const identity = JSON.stringify([resource.api, resource.model, resource.name])
			const occurrence = seen.get(identity) ?? 0
			seen.set(identity, occurrence + 1)
			return { resource, key: `${identity}:${occurrence}` }
		})
	})

	const isNoneFound = $derived(discoveryQuery.data !== undefined && resources.length === 0)

	function selectedIndex(resource: DiscoveredResource, key: string) {
		const picked = pickedVariants.get(key)
		const index = resource.variants.findIndex((variant) => variant.name === picked)
		return Math.max(index, 0)
	}

	function selectVariant(resource: DiscoveredResource, key: string, index: number) {
		const variant = resource.variants[index]
		if (variant !== undefined) pickedVariants.set(key, variant.name)
	}

	const allConfigsJson = $derived(
		formatJson(
			keyedResources.flatMap(({ resource, key }) => {
				const variant = resource.variants[selectedIndex(resource, key)]
				return variant === undefined ? [] : [toResourceJson(variant)]
			})
		)
	)

	// A pick belongs to one discovery service, so it does not carry to another.
	$effect.pre(() => {
		void partID
		void resourceName
		pickedVariants.clear()
	})

	async function copyText(text: string) {
		try {
			await globalThis.navigator.clipboard.writeText(text)
			copyError = null
		} catch (error) {
			copyError = new Error('Could not copy to the clipboard', { cause: error })
		}
	}

	function copy(text: string) {
		void copyText(text)
	}
</script>

{#snippet preview(variant: appRobotApi.ComponentConfig)}
	{#if componentPreview}
		<ComponentPreviewFrame
			{partID}
			{resourceName}
			{variant}
			{componentPreview}
		/>
	{/if}
{/snippet}

<ConnectionStatus {partID}>
	{#snippet connected()}
		<div class="@container min-w-0">
			<ControlSection
				title="Resource preview"
				class="min-w-0 flex-col gap-2"
				{sectionErrors}
			>
				<Section.Body isLoading={discoveryQuery.isFetching}>
					<div class="flex items-center gap-2">
						<div class="min-w-0 flex-1">
							<RefetchController
								{refetchInterval}
								queries={[discoveryQuery]}
							/>
						</div>
						{#if resources.length > 0}
							<CopyButton
								data={allConfigsJson}
								ariaLabel="Copy all configs"
							/>
						{/if}
					</div>

					{#if isNoneFound}
						<p class="text-subtle-2 text-xs">No resources discovered</p>
					{/if}

					{#if resources.length > 0}
						<div
							class={['grid min-w-0 grid-cols-1 gap-2', resources.length > 1 && '@2xl:grid-cols-2']}
						>
							{#each keyedResources as { resource, key } (key)}
								<DiscoveredResourceBlock
									{resource}
									bind:selectedIndex={
										() => selectedIndex(resource, key),
										(index) => {
											selectVariant(resource, key, index)
										}
									}
									preview={componentPreview ? preview : undefined}
									oncopy={copy}
									{onaddcomponent}
								/>
							{/each}
						</div>
					{/if}
				</Section.Body>
			</ControlSection>
		</div>
	{/snippet}
</ConnectionStatus>
