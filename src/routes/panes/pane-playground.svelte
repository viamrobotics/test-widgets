<script lang="ts">
	import {
		addPaneToUpperRight,
		type LayoutNode,
		type PaneNode,
		Panes,
		type PaneState,
		raiseFloat,
		removePane,
		selectPane,
	} from '@viamrobotics/prime-panes'
	import { useMachineStatus } from '@viamrobotics/svelte-sdk'
	import { formatResourceAPI } from '#lib/format-resource-api.js'
	import { formatResourceKey } from '#lib/format-resource-key.js'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { type NamedResourceStatus } from '#lib/resource.js'
	import WidgetsProvider from '#lib/WidgetsProvider.svelte'
	import { tick, untrack } from 'svelte'

	import ResourceSidebar from '../resources/resource-sidebar.svelte'
	import { sidebarGroups } from '../resources/sidebar-groups'
	import { dropDepartedPanes } from './drop-departed-panes'
	import { initialMotorLayout } from './initial-motor-layout'
	import { layoutMinimum } from './layout-minimum'
	import { layoutPanes } from './layout-panes'
	import { floatEntryHolding, hasPane } from './pane-location'
	import PaneWidgetList from './pane-widget-list.svelte'
	import { type ResourcePane, resourcePaneLabel, resourcePanes } from './resource-pane'
	import ResourcePaneFrame from './resource-pane-frame.svelte'
	import { resourcePaneMinimum } from './resource-pane-minimums'
	import { snapSplitRatios, splitRatiosKey } from './snap-split-ratios'

	interface Props {
		partID: string
		/**
		 * The key of the resource whose widgets the sidebar lists. Bindable, so the page can keep it
		 * in the URL. Unset or unknown lists the resource the layout opens on.
		 */
		selectedKey?: string
	}

	let { partID, selectedKey = $bindable() }: Props = $props()

	let addedSplits = 0

	const machineStatus = useMachineStatus(() => partID)

	// $state.raw: prime-panes compares layouts by reference to tell an accepted change from a veto.
	let editedLayout = $state.raw<LayoutNode<ResourcePane>>()
	let isEdited = $state(false)

	// The Panes box, which the padding of the main around it leaves out.
	let measuredWidth = $state(0)
	let measuredHeight = $state(0)

	// The splitters keep their panel shares when their own box resizes, and drop a new ratio that
	// arrives in the same pass. The snap therefore sizes against the box one frame after it moved.
	let panesWidth = $state(0)
	let panesHeight = $state(0)

	let host = $state<HTMLElement>()
	let sidebar = $state<HTMLElement>()
	let selectedPaneId = $state<string>()

	const error = $derived(machineStatus.query.error ?? null)

	// Only the resources with a widget to host. The camera widget reads picture-in-picture from
	// context, as WidgetsProvider provides it.
	const statuses = $derived(
		(error ? [] : (machineStatus.current?.resources ?? [])).flatMap(
			(resource): NamedResourceStatus[] => {
				const { name } = resource
				return name && resourcePanes(name).length > 0 ? [{ ...resource, name }] : []
			}
		)
	)

	const sidebarOrder = $derived(sidebarGroups(statuses).flatMap((group) => group.resources))
	const resources = $derived(statuses.map(({ name }) => name))

	// The layout opens on the first motor, or on the first resource in the sidebar.
	const openingResource = $derived(
		sidebarOrder.find(({ name }) => formatResourceAPI(name) === ResourceTriplets.Motor) ??
			sidebarOrder.at(0)
	)

	const shownKey = $derived(
		statuses.some(({ name }) => formatResourceKey(name) === selectedKey)
			? selectedKey
			: openingResource && formatResourceKey(openingResource.name)
	)

	// Keyed on the key, so a status poll that returns equal resources keeps the same layout.
	const openingKey = $derived(openingResource && formatResourceKey(openingResource.name))
	const openingLayout = $derived.by(() => {
		if (openingKey === undefined) return undefined
		return untrack(() => {
			const first = resources.find((name) => formatResourceKey(name) === openingKey)
			if (!first) return undefined
			return formatResourceAPI(first) === ResourceTriplets.Motor
				? initialMotorLayout(first)
				: resourcePanes(first).at(0)
		})
	})

	// A status poll that returns equal resources keeps the same set, so the layout below stays put.
	const livePaneKey = $derived(formatLivePaneKey(resources))

	const livePaneIds = $derived(new Set(livePaneKey.split('\n')))

	const storedLayout = $derived(isEdited ? editedLayout : openingLayout)

	// What the panes draw: the stored layout without the panes of a resource that left the machine,
	// with every split snapped to its panes' minimums in the Panes box, so a resize snaps them again.
	const layout = $derived.by(() => {
		const present = dropDepartedPanes(storedLayout, livePaneIds)
		return (
			present &&
			snapSplitRatios(present, { width: panesWidth, height: panesHeight }, resourcePaneMinimum)
		)
	})

	// A row is selected while its pane is on show, so closing the pane or covering it with another
	// tab deselects the row and the next pick of it shows the pane again.
	const selectedShownPaneId = $derived(
		layoutPanes(layout).find(({ pane, isShown }) => isShown && pane.id === selectedPaneId)?.pane.id
	)

	const openPaneIds = $derived(new Set(layoutPanes(layout).map(({ pane }) => pane.id)))

	$effect(() => {
		const [width, height] = [measuredWidth, measuredHeight]
		const frame = requestAnimationFrame(() => {
			panesWidth = width
			panesHeight = height
		})

		return () => cancelAnimationFrame(frame)
	})

	function formatLivePaneKey(resourceList: typeof resources) {
		const ids: string[] = []
		for (const name of resourceList) {
			for (const { id } of resourcePanes(name)) ids.push(id)
		}
		return ids.join('\n')
	}

	// Every layout change passes through here, so each split snaps to its panes' minimums. A resize
	// the snap would only put back where it was is refused, so prime-panes resets the split.
	function setLayout(next: LayoutNode<ResourcePane> | undefined) {
		const snapped =
			next && snapSplitRatios(next, { width: panesWidth, height: panesHeight }, resourcePaneMinimum)

		if (snapped !== next && splitRatiosKey(snapped) === splitRatiosKey(layout)) return
		editedLayout = snapped
		isEdited = true
	}

	function showPane(pane: PaneNode<ResourcePane>) {
		if (!hasPane(layout, pane.id)) {
			addedSplits += 1
			return addPaneToUpperRight(layout, pane, `added-split-${addedSplits}`)
		}

		const shown = selectPane(layout, pane.id)
		const floatEntryId = floatEntryHolding(shown, pane.id)
		return floatEntryId ? raiseFloat(shown, floatEntryId) : shown
	}

	// Focuses the pane's move trigger, or its dock trigger when it floats. Whether it was found.
	function focusPane(paneId: string) {
		const trigger = host?.querySelector<HTMLElement>(
			`[data-pane-id="${CSS.escape(paneId)}"] [data-pane-focus]`
		)

		trigger?.focus()
		return trigger !== null && trigger !== undefined
	}

	async function pick(pane: PaneNode<ResourcePane>) {
		selectedPaneId = pane.id
		const next = showPane(pane)
		if (next !== layout) setLayout(next)
		await tick()
		focusPane(pane.id)
	}

	// Removes one pane, wherever it sits, then moves focus where it can carry on: the pane that took
	// the closed one's place in layout order, or the closed pane's row in the sidebar when none is
	// left.
	async function closePane(paneId: string) {
		const index = layoutPanes(layout).findIndex(({ pane }) => pane.id === paneId)
		setLayout(removePane(layout, paneId))
		await tick()

		const remaining = layoutPanes(layout).map(({ pane }) => pane.id)
		const nearest = remaining.toSorted(
			(a, b) =>
				Math.abs(remaining.indexOf(a) - index) - Math.abs(remaining.indexOf(b) - index) ||
				remaining.indexOf(a) - remaining.indexOf(b)
		)

		if (nearest.some((id) => focusPane(id))) return
		sidebar?.querySelector<HTMLElement>(`[data-pane-row="${CSS.escape(paneId)}"]`)?.focus()
	}
</script>

<WidgetsProvider>
	<div class="@container flex min-h-0 flex-1 flex-col">
		<div class="flex min-h-0 flex-1 flex-col @xl:flex-row">
			<div
				bind:this={sidebar}
				class="contents"
			>
				<ResourceSidebar
					resources={statuses}
					isLoading={machineStatus.current === undefined && error === null}
					{error}
					selectedKey={shownKey}
					onselect={(key) => (selectedKey = key)}
				>
					{#snippet selectedContent(resource)}
						<PaneWidgetList
							resource={resource.name}
							{openPaneIds}
							shownPaneId={selectedShownPaneId}
							onpick={pick}
						/>
					{/snippet}
				</ResourceSidebar>
			</div>
			<main
				bind:this={host}
				class="min-h-0 min-w-0 flex-1 p-2"
			>
				<!-- The padding stays on the main, so this box is the one the Panes fill. -->
				<div
					bind:clientWidth={measuredWidth}
					bind:clientHeight={measuredHeight}
					class="size-full"
				>
					<Panes
						bind:layout={() => layout, setLayout}
						class="size-full"
						paneLabel={(node) => resourcePaneLabel(node.data)}
						floatMinSize={(entry) => layoutMinimum(entry.content, resourcePaneMinimum)}
					>
						{#snippet pane(node: PaneNode<ResourcePane>, paneState: PaneState)}
							<ResourcePaneFrame
								{node}
								{paneState}
								{partID}
								onremove={() => closePane(node.id)}
							/>
						{/snippet}
						{#snippet empty()}
							<div
								class="border-light text-subtle-2 flex size-full items-center justify-center border text-sm"
							>
								No panes. Pick one of a resource's widgets to add one.
							</div>
						{/snippet}
					</Panes>
				</div>
			</main>
		</div>
	</div>
</WidgetsProvider>
