<script
	module
	lang="ts"
>
	const PCD_MIME_TYPE = 'pointcloud/pcd'
</script>

<script lang="ts">
	import type { Snippet } from 'svelte'
	import type { Vector3Tuple } from 'three'

	import { Banner } from '@viamrobotics/prime-ui'
	import { Visualizer } from '@viamrobotics/visualization'
	import { MeasureTool } from '@viamrobotics/visualization/plugins/measure-tool'

	import type { MediaFitState } from '../../MediaFrame/media-fit.svelte'
	import type {
		MediaFrameAddToDataset,
		MediaFrameCapture,
	} from '../../MediaFrame/media-frame-capture'

	import { MediaFrame } from '../../MediaFrame/index'
	import Download from './Download.svelte'
	import Inputs from './Inputs.svelte'
	import { NO_POINT_CLOUD_REASON } from './no-point-cloud-reason'
	import PointCloudView from './PointCloudView.svelte'
	import ReleaseWorldOnUnmount from './ReleaseWorldOnUnmount.svelte'
	import SceneCapture from './SceneCapture.svelte'

	interface Props {
		/**
		 * The bytes of a PCD file. `undefined` before the first cloud lands, which draws an empty box,
		 * or `placeholder`, and holds back the frame's actions.
		 */
		data: Uint8Array | undefined
		/** Names the frame, such as the host section's heading. */
		label: string
		/** From `createMediaFit` with `CANVAS_FITS`. Shows the frame's Fit select. Absent, the canvas keeps its square. */
		fit?: MediaFitState
		/** Bind it to show the frame's `Start feed automatically` checkbox, after the actions. */
		startAutomatically?: boolean
		/**
		 * From `useAddToDatasetAction`. Shows the frame's Add to dataset action, which adds the PCD bytes
		 * and previews them with a capture of the scene. Ignored without a host `form`: the legacy
		 * `onaddimage` handler takes images only.
		 */
		addToDataset?: Omit<MediaFrameAddToDataset, 'captureFrame'>
		/** With `onstart` set, `false` shows the frame's splash and draws no scene. */
		running?: boolean
		startLabel?: string
		/** Set for a cloud that keeps updating. A still cloud has nothing to play in picture-in-picture. */
		hasPictureInPicture?: boolean
		/** Host controls, such as its poll control, placed last. */
		children?: Snippet
		/** Drawn in place of the empty box until the first cloud lands, such as a progress bar. */
		placeholder?: Snippet
		onstart?: () => void
	}

	let {
		data,
		label,
		children,
		fit,
		startAutomatically = $bindable(),
		addToDataset,
		hasPictureInPicture = false,
		running = true,
		onstart,
		startLabel,
		placeholder,
	}: Props = $props()

	let up: Vector3Tuple = $state([0, 0, 1])
	let pointSize = $state(0.02)
	let container = $state<HTMLElement>()

	let parseError = $state<Error>()
	// The bytes the scene shows, which trail `data` by one parse.
	let drawnData = $state.raw<Uint8Array>()

	function ondrawn(bytes: Uint8Array) {
		drawnData = bytes
		parseError = undefined
	}

	function onerror(error: Error) {
		parseError = error
	}

	function findCanvas() {
		return container?.querySelector('canvas') ?? undefined
	}

	// The frame outlives its cloud when the host's source changes, so the last cloud's state goes with it.
	$effect(() => {
		if (data !== undefined) return
		drawnData = undefined
		parseError = undefined
	})

	let captureScene = $state<() => Promise<MediaFrameCapture>>()
	let redrawScene = $state<() => void>()

	async function captureFrame() {
		if (!captureScene) throw new Error('The point cloud has no canvas to capture')
		return captureScene()
	}

	async function capturePointCloud(): Promise<MediaFrameCapture> {
		// Read before the capture awaits, so a poll landing meanwhile cannot swap in bytes the preview does not show.
		const binaryData = drawnData
		if (!binaryData) throw new Error('No point cloud is drawn yet')
		return { binaryData, mimeType: PCD_MIME_TYPE, preview: await captureFrame() }
	}

	const pointCloudDataset = $derived(
		addToDataset?.form ? { ...addToDataset, captureFrame: capturePointCloud } : undefined
	)

	const pictureInPicture = $derived({
		key: `${label}-point-cloud`,
		stream: () => {
			const stream = findCanvas()?.captureStream()
			// The scene renders on demand, so a still cloud sends the stream no frame until it redraws.
			redrawScene?.()
			return stream
		},
	})
</script>

{#snippet media()}
	<div
		bind:this={container}
		class="absolute inset-0"
	>
		{#if data !== undefined && running}
			<!-- Keyboard input is off, so the embedded scene takes no shortcut from the host page. -->
			<Visualizer inputBindingsEnabled={false}>
				<PointCloudView
					{data}
					name={label}
					{pointSize}
					{up}
					{ondrawn}
					{onerror}
				/>
				<SceneCapture
					bind:captureScene
					bind:redrawScene
				/>
				<MeasureTool />
				<ReleaseWorldOnUnmount />
			</Visualizer>
		{:else if placeholder}
			{@render placeholder()}
		{:else}
			<div class="bg-medium absolute inset-0"></div>
		{/if}
		{#if parseError}
			<!-- Centered, clear of the visualizer's toolbar at the top and its buttons in the corners. -->
			<div class="absolute inset-x-2 top-1/2 z-10 -translate-y-1/2">
				<Banner variant="danger">
					<Banner.Title>{parseError.message}</Banner.Title>
				</Banner>
			</div>
		{/if}
	</div>
{/snippet}

{#snippet overlay()}
	{#if data !== undefined}
		<Inputs
			bind:pointSize
			bind:up
		/>
	{/if}
{/snippet}

<MediaFrame
	{label}
	{media}
	{overlay}
	aspectRatio="1 / 1"
	optionsCorner="bottom-left"
	{running}
	{startLabel}
	{onstart}
	emptyReason={data === undefined ? NO_POINT_CLOUD_REASON : undefined}
>
	<MediaFrame.Actions {fit}>
		<MediaFrame.Screenshot {captureFrame} />
		{#if hasPictureInPicture}
			<MediaFrame.PictureInPicture {pictureInPicture} />
		{/if}
		{#if pointCloudDataset}
			<MediaFrame.AddToDataset addToDataset={pointCloudDataset} />
		{/if}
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
	<div class="flex">
		<Download {data} />
	</div>
	{@render children?.()}
</MediaFrame>
