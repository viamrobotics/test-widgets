<!--
@component
Draws the objects a vision service segmented in one scene: every object's point cloud with its
geometries over it, on the camera's whole cloud when the host has it. The View select shows one
object alone, and All objects brings the rest back. The objects' values are listed below the scene.
-->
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
		/** The bytes of the PCD the objects were cut from, drawn dimmed behind them. */
		backdrop?: Uint8Array
		/** Names the frame, such as the host section's heading. */
		label: string
		/** Picks the camera. Drawn first under the media. */
		source?: Snippet
		/** Host controls placed in the frame's controls, after the View select. */
		children?: Snippet
		/** Bind it to show the frame's `Start feed automatically` checkbox. */
		startAutomatically?: boolean
		/** With `onStart` set, `false` shows the frame's splash and draws no scene. */
		running?: boolean
		onStart?: () => void
		startLabel?: string
		/** Drawn in place of the scene until the first response, such as a progress bar. */
		placeholder?: Snippet
	}

	let {
		objects,
		backdrop,
		label,
		source,
		children,
		startAutomatically = $bindable(),
		running = true,
		onStart,
		startLabel,
		placeholder,
	}: Props = $props()

	const ALL_OBJECTS = 'all'

	const objectName = (index: number) => `Object ${String(index + 1)}`

	// Kept here, so the choices outlast the scene, which unmounts while the frame shows its splash.
	let up: Vector3Tuple = $state([...DEFAULT_UP_AXIS])
	let pointSize = $state(DEFAULT_POINT_SIZE_M)

	let pickedIndex = $state<number>()
	// A refetch can return fewer objects than the one in focus.
	const focusedIndex = $derived(
		pickedIndex !== undefined && pickedIndex < (objects?.length ?? 0) ? pickedIndex : undefined
	)

	const viewItems = $derived([
		{ value: ALL_OBJECTS, label: 'All objects' },
		...(objects ?? []).map((_, index) => ({ value: String(index), label: objectName(index) })),
	])

	const getView = () => (focusedIndex === undefined ? ALL_OBJECTS : String(focusedIndex))
	const setView = (next: string | undefined) => {
		if (next === undefined) return
		pickedIndex = next === ALL_OBJECTS ? undefined : Number(next)
	}

	let capture = $state<() => Promise<MediaFrameCapture>>()

	const screenshot = async () => {
		if (!capture) throw new Error('The object point clouds have no canvas to capture')
		return capture()
	}

	const hasObjects = $derived(objects !== undefined && objects.length > 0)

	// The scene draws every object at one origin, so objects reported in different frames overlap.
	const hasMixedFrames = $derived(
		new Set(
			(objects ?? []).flatMap(({ geometries }) => (geometries ? [geometries.referenceFrame] : []))
		).size > 1
	)

	const id = $props.id()
</script>

{#snippet media()}
	<div class="absolute inset-0">
		{#if objects !== undefined && objects.length > 0 && running}
			<ObjectScene
				{objects}
				{focusedIndex}
				{backdrop}
				bind:pointSize
				bind:up
				bind:capture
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
		{running}
		{onStart}
		{startLabel}
		{source}
	>
		<MediaFrame.Actions>
			<MediaFrame.Screenshot {screenshot} />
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
					items={viewItems}
					aria-labelledby="{id}-view"
					bind:value={getView, setView}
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
