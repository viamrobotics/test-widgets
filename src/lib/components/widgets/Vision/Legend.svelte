<script lang="ts">
	import type { Classification } from '@viamrobotics/sdk'

	import { mdiChevronDown } from '@mdi/js'
	import { ToggleButtons } from '@viamrobotics/prime-controls'
	import { Collapsible, Icon } from '@viamrobotics/prime-ui'
	import { SvelteSet } from 'svelte/reactivity'

	import { useDetections } from './context.svelte'
	import DetectionRow from './DetectionRow.svelte'
	import { type LegendView, MAX_CLASSIFICATIONS, VIEW_ITEMS } from './legend.ts'

	interface Props {
		detectionsSupported: boolean
		classificationsSupported: boolean
		classifications?: Classification[]
	}

	const { classifications = [], detectionsSupported, classificationsSupported }: Props = $props()

	const expandedLabels = new SvelteSet<string>()

	const context = useDetections('Legend')

	let hoveredLabel = $state<keyof typeof context.byLabel>()
	let viewOverride = $state.raw<{ for: typeof viewKey; view: LegendView }>()

	const defaultView = $derived<LegendView>(detectionsSupported ? 'detections' : 'classifications')
	const viewKey = $derived({ detectionsSupported })
	const selectedView = $derived(viewOverride?.for === viewKey ? viewOverride.view : defaultView)
	const sortedClassifications = $derived(classifications.toSorted(compareConfidence))

	function isLegendView(value: string | undefined): value is LegendView {
		return value === 'detections' || value === 'classifications'
	}

	function selectView(next: string | undefined) {
		if (isLegendView(next)) viewOverride = { for: viewKey, view: next }
	}

	function setExpanded(label: string, isExpanded: boolean) {
		if (isExpanded) {
			expandedLabels.add(label)
		} else {
			expandedLabels.delete(label)
		}
	}

	$effect.pre(() => {
		if (hoveredLabel === undefined) {
			context.hovered.clear()
		} else {
			const data = context.byLabel[hoveredLabel]

			if (data) {
				for (const detection of data.detections) {
					context.hovered.add(detection.id)
				}
			}
		}
	})

	$effect.pre(() => {
		if (context.selected === undefined) return
		for (const [label, { detections }] of Object.entries(context.byLabel)) {
			if (detections.some((d) => d.id === context.selected)) {
				expandedLabels.add(label)
				break
			}
		}
	})

	function compareConfidence(a: Classification, b: Classification) {
		return b.confidence - a.confidence
	}
</script>

<div class="flex flex-col gap-1 text-xs">
	{#if detectionsSupported && classificationsSupported}
		<ToggleButtons
			bind:value={() => selectedView, selectView}
			aria-label="Legend view"
			items={VIEW_ITEMS}
		/>
	{/if}

	{#if selectedView === 'classifications'}
		<ul
			aria-label="Classifications"
			class="flex flex-col gap-0.5"
		>
			{#each sortedClassifications.slice(0, MAX_CLASSIFICATIONS) as classification (classification)}
				<li class="flex min-w-0 items-center justify-between gap-2">
					<span class="control-label min-w-0 truncate">{classification.className}</span>
					<span class="readout font-roboto-mono shrink-0">
						<span class="readout-value">{(classification.confidence * 100).toFixed(2)}</span>
						<span class="readout-suffix">%</span>
					</span>
				</li>
			{/each}
		</ul>
	{:else}
		<ul
			aria-label="Labels"
			class="flex flex-col"
		>
			{#each Object.entries(context.byLabel) as [label, { detections, color }] (label)}
				<li>
					<Collapsible
						bind:open={() => expandedLabels.has(label), (isOpen) => setExpanded(label, isOpen)}
					>
						<Collapsible.Trigger
							class="button button-ghost button-compact w-full"
							onpointerover={() => (hoveredLabel = label)}
							onpointerleave={() => (hoveredLabel = undefined)}
						>
							{#snippet indicator()}
								<span class="flex shrink-0 items-center gap-2">
									<span class="pill">{detections.length}</span>
									<Icon
										class="text-subtle-2 transition-transform group-data-[state=open]:rotate-180"
										icon={mdiChevronDown}
										size="sm"
									/>
								</span>
							{/snippet}
							<span class="flex min-w-0 items-center gap-2">
								<span
									class="size-3 shrink-0"
									style:background-color={color}
									aria-hidden="true"
								></span>
								<span class="min-w-0 truncate">{label}</span>
							</span>
						</Collapsible.Trigger>
						<Collapsible.Content>
							<ul
								aria-label="{label} detections"
								class="flex flex-col pl-6"
							>
								{#each detections as detection (detection.id)}
									<li>
										<DetectionRow {detection}>
											{#snippet label()}{detection.className}{/snippet}
										</DetectionRow>
									</li>
								{/each}
							</ul>
						</Collapsible.Content>
					</Collapsible>
				</li>
			{/each}
		</ul>
	{/if}
</div>
