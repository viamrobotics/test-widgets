<!--
@component
Draws the objects a vision service segmented in one scene: every object's point cloud with its
geometries over it, on the camera's whole cloud when the host has it. The View select shows one
object alone, and All objects brings the rest back. The objects' values are listed below the scene.
-->
<script
	module
	lang="ts"
>
	const ALL_OBJECTS = 'all'
</script>

<script lang="ts">
	import type { PointCloudObject } from '@viamrobotics/sdk'
	import type { MediaFrameCapture } from '#lib/components/MediaFrame/media-frame-capture.js'
	import type { Snippet } from 'svelte'
	import type { Vector3Tuple } from 'three'

	import { Select } from '@viamrobotics/prime-controls'
	import { Banner } from '@viamrobotics/prime-ui'
	import { MediaFrame } from '#lib/components/MediaFrame/index.js'

	import ObjectList from './ObjectList.svelte'
	import ObjectScene, { DEFAULT_POINT_SIZE_M, DEFAULT_UP_AXIS } from './ObjectScene.svelte'

	interface Props {
		/** `undefined` before the first response, which draws `placeholder` in the frame. */
		objects: PointCloudObject[] | undefined
		/** Names the frame, such as the host section's heading. */
		label: string
		/** The bytes of the PCD the objects were cut from, drawn dimmed behind them. */
		backdrop?: Uint8Array
		/** Bind it to show the frame's `Start feed automatically` checkbox. */
		startAutomatically?: boolean
		/** With `onstart` set, `false` shows the frame's splash and draws no scene. */
		running?: boolean
		startLabel?: string
		/** Picks the camera. Drawn first in the frame's options panel. */
		source?: Snippet
		/** Host controls placed in the frame's controls, after the View select. */
		children?: Snippet
		/** Drawn in place of the scene until the first response, such as a progress bar. */
		placeholder?: Snippet
		onstart?: () => void
	}

	let {
		objects,
		backdrop,
		label,
		source,
		children,
		startAutomatically = $bindable(),
		running = true,
		onstart,
		startLabel,
		placeholder,
	}: Props = $props()

	const id = $props.id()

	function objectName(index: number) {
		return `Object ${String(index + 1)}`
	}

	// Kept here, so the choices outlast the scene, which unmounts while the frame shows its splash.
	let up: Vector3Tuple = $state([...DEFAULT_UP_AXIS])
	let pointSize = $state(DEFAULT_POINT_SIZE_M)

	let pickedIndex = $state<number>()
	let captureScene = $state<() => Promise<MediaFrameCapture>>()

	// A refetch can return fewer objects than the one in focus.
	const focusedIndex = $derived(
		pickedIndex !== undefined && pickedIndex < (objects?.length ?? 0) ? pickedIndex : undefined
	)

	const viewItems = $derived([
		{ value: ALL_OBJECTS, label: 'All objects' },
		...(objects ?? []).map((_, index) => ({ value: String(index), label: objectName(index) })),
	])

	function resolveView() {
		return focusedIndex === undefined ? ALL_OBJECTS : String(focusedIndex)
	}

	function setView(next: string | undefined) {
		if (next === undefined) return
		pickedIndex = next === ALL_OBJECTS ? undefined : Number(next)
	}

	async function captureFrame() {
		if (!captureScene) throw new Error('The object point clouds have no canvas to capture')
		return captureScene()
	}

	const hasObjects = $derived(objects !== undefined && objects.length > 0)

	// The scene draws every object at one origin, so objects reported in different frames overlap.
	const hasMixedFrames = $derived(
		new Set(
			(objects ?? []).flatMap(({ geometries }) => (geometries ? [geometries.referenceFrame] : []))
		).size > 1
	)
</script>

{#snippet media()}
	<div class="absolute inset-0">
		{#if objects !== undefined && objects.length > 0 && running}
			<ObjectScene
				bind:pointSize
				bind:up
				bind:captureScene
				{objects}
				{focusedIndex}
				{backdrop}
			/>
		{:else if objects === undefined}
			{@render placeholder?.()}
		{:else if running}
			<p class="text-subtle-2 grid size-full place-content-center p-2 text-xs">
				The service returned no objects.
			</p>
		{/if}
	</div>
{/snippet}

<div class="flex min-w-0 flex-col gap-2">
	<MediaFrame
		{label}
		{media}
		aspectRatio="1 / 1"
		optionsCorner="bottom-left"
		{running}
		{startLabel}
		{source}
		{onstart}
	>
		<MediaFrame.Actions>
			<MediaFrame.Screenshot {captureFrame} />
		</MediaFrame.Actions>
		{#if startAutomatically !== undefined}
			<MediaFrame.Options>
				<MediaFrame.StartAutomatically
					bind:checked={
						() => startAutomatically ?? false,
						(checked) => {
							startAutomatically = checked
						}
					}
				/>
			</MediaFrame.Options>
		{/if}
		{#if hasObjects}
			<div class="flex max-w-60 items-center gap-2">
				<span
					id="{id}-view"
					class="control-label shrink-0"
				>
					View
				</span>
				<Select
					bind:value={resolveView, setView}
					aria-labelledby="{id}-view"
					items={viewItems}
				/>
			</div>
		{/if}
		{@render children?.()}
	</MediaFrame>

	{#if hasMixedFrames}
		<div class="px-2">
			<Banner variant="warning">
				<Banner.Title>Objects are in different frames and are drawn at one origin.</Banner.Title>
			</Banner>
		</div>
	{/if}

	{#if objects !== undefined && objects.length > 0}
		<div class="px-2">
			<ObjectList
				{objects}
				withPreview={false}
			/>
		</div>
	{/if}
</div>
