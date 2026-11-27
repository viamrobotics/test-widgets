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
	import { getResourceAPI } from '#lib/get-resource-api.js'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import WidgetsProvider from '#lib/WidgetsProvider.svelte'
	import { tick, untrack } from 'svelte'

	import { dropDepartedPanes } from './drop-departed-panes'
	import { initialMotorLayout } from './initial-motor-layout'
	import { layoutMinimum } from './layout-minimum'
	import { layoutPanes } from './layout-panes'
	import { floatEntryHolding, hasPane } from './pane-location'
	import { type ResourcePane, resourcePaneLabel, resourcePanes } from './resource-pane'
	import ResourcePaneFrame from './resource-pane-frame.svelte'
	import { resourcePaneMinimum } from './resource-pane-minimums'
	import ResourceTree from './resource-tree.svelte'
	import { snapSplitRatios, splitRatiosKey } from './snap-split-ratios'

	interface Props {
		partID: string
	}

	const { partID }: Props = $props()

	const machineStatus = useMachineStatus(() => partID)

	// The camera widget reads picture-in-picture from context, as the widgets view provides it.

	// Motors first so the first motor still opens the layout, then arms, motion services, bases,
	// gantries, servos, grippers, boards, switches, buttons, sensors, movement sensors, power sensors,
	// encoders, input controllers, cameras, vision services, SLAM services, audio
	// inputs, audio outputs, discovery services, and ML model services.
	const HOSTED_APIS = [
		ResourceTriplets.Motor,
		ResourceTriplets.Arm,
		ResourceTriplets.Motion,
		ResourceTriplets.Base,
		ResourceTriplets.Gantry,
		ResourceTriplets.Servo,
		ResourceTriplets.Gripper,
		ResourceTriplets.Board,
		ResourceTriplets.Switch,
		ResourceTriplets.Button,
		ResourceTriplets.Sensor,
		ResourceTriplets.MovementSensor,
		ResourceTriplets.PowerSensor,
		ResourceTriplets.Encoder,
		ResourceTriplets.InputController,
		ResourceTriplets.Camera,
		ResourceTriplets.Vision,
		ResourceTriplets.Slam,
		ResourceTriplets.AudioInput,
		ResourceTriplets.AudioOutput,
		ResourceTriplets.Discovery,
		ResourceTriplets.MLModel,
	]
	const resources = $derived(
		HOSTED_APIS.flatMap((api) =>
			(machineStatus.current?.resources ?? []).flatMap(({ name }) =>
				name && getResourceAPI(name) === api ? [name] : []
			)
		)
	)

	// Keyed on the name, so a status poll that returns equal resources keeps the same layout.
	const firstResourceName = $derived(resources.at(0)?.name)
	const openingLayout = $derived.by(() => {
		if (firstResourceName === undefined) return undefined
		return untrack(() => {
			const first = resources.find(({ name }) => name === firstResourceName)
			if (!first) return undefined
			return getResourceAPI(first) === ResourceTriplets.Motor
				? initialMotorLayout(first)
				: resourcePanes(first).at(0)
		})
	})

	// A status poll that returns equal resources keeps the same set, so the layout below stays put.
	const livePaneKey = $derived(
		resources.flatMap((resource) => resourcePanes(resource).map(({ id }) => id)).join('\n')
	)
	const livePaneIds = $derived(new Set(livePaneKey.split('\n')))

	// $state.raw: prime-panes compares layouts by reference to tell an accepted change from a veto.
	let editedLayout = $state.raw<LayoutNode<ResourcePane>>()
	let isEdited = $state(false)
	const storedLayout = $derived(isEdited ? editedLayout : openingLayout)

	// The Panes box, which the padding of the main around it leaves out.
	let measuredWidth = $state(0)
	let measuredHeight = $state(0)

	// The splitters keep their panel shares when their own box resizes, and drop a new ratio that
	// arrives in the same pass. The snap therefore sizes against the box one frame after it moved.
	let panesWidth = $state(0)
	let panesHeight = $state(0)
	$effect(() => {
		const [width, height] = [measuredWidth, measuredHeight]
		const frame = requestAnimationFrame(() => {
			panesWidth = width
			panesHeight = height
		})
		return () => cancelAnimationFrame(frame)
	})

	let host = $state<HTMLElement>()
	let tree = $state<HTMLElement>()
	let selectedPaneId = $state<string>()
	let addedSplits = 0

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

	/**
	 * Every layout change passes through here, so each split snaps to its panes' minimums. A
	 * resize the snap would only put back where it was is refused, so prime-panes resets the split.
	 */
	const setLayout = (next: LayoutNode<ResourcePane> | undefined) => {
		const snapped =
			next && snapSplitRatios(next, { width: panesWidth, height: panesHeight }, resourcePaneMinimum)
		if (snapped !== next && splitRatiosKey(snapped) === splitRatiosKey(layout)) return
		editedLayout = snapped
		isEdited = true
	}

	const showPane = (pane: PaneNode<ResourcePane>) => {
		if (!hasPane(layout, pane.id)) {
			addedSplits += 1
			return addPaneToUpperRight(layout, pane, `added-split-${addedSplits}`)
		}
		const shown = selectPane(layout, pane.id)
		const floatEntryId = floatEntryHolding(shown, pane.id)
		return floatEntryId ? raiseFloat(shown, floatEntryId) : shown
	}

	/** Focuses the pane's move trigger, or its dock trigger when it floats. Whether it was found. */
	const focusPane = (paneId: string) => {
		const trigger = host?.querySelector<HTMLElement>(
			`[data-pane-id="${CSS.escape(paneId)}"] [data-pane-focus]`
		)
		trigger?.focus()
		return trigger !== null && trigger !== undefined
	}

	const pick = async (pane: PaneNode<ResourcePane>) => {
		selectedPaneId = pane.id
		const next = showPane(pane)
		if (next !== layout) setLayout(next)
		await tick()
		focusPane(pane.id)
	}

	/**
	 * Removes one pane, wherever it sits, then moves focus where it can carry on: the pane that took
	 * the closed one's place in tree order, or the closed pane's row in the tree when none is left.
	 */
	const closePane = async (paneId: string) => {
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
		tree
			?.querySelector<HTMLElement>(`[role="treeitem"][data-value="${CSS.escape(paneId)}"]`)
			?.focus()
	}
</script>

<WidgetsProvider>
	<div class="flex min-h-0 flex-1">
		<nav
			bind:this={tree}
			aria-label="Resources"
			class="border-light w-60 shrink-0 overflow-auto border-r bg-white p-1"
		>
			{#if machineStatus.query.error}
				<p class="text-danger-dark p-2 text-sm">Could not load this machine's resources.</p>
			{:else if machineStatus.current === undefined}
				<p class="text-subtle-2 p-2 text-sm">Loading resources...</p>
			{:else if resources.length === 0}
				<p class="text-subtle-2 p-2 text-sm">This machine has no resources the playground hosts.</p>
			{:else}
				<ResourceTree
					{resources}
					selected={selectedShownPaneId}
					onpick={pick}
				/>
			{/if}
		</nav>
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
					paneLabel={(node) => resourcePaneLabel(node.data)}
					floatMinSize={(entry) => layoutMinimum(entry.content, resourcePaneMinimum)}
					class="size-full"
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
</WidgetsProvider>
