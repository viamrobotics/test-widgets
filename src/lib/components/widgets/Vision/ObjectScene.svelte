<!--
@component
The scene both object views draw: a visualizer with the objects' point clouds and geometries, the
View panel for point size and the up axis, and the measure tool. Fill a positioned box with it.
A parse error shows over the scene until the next response replaces the objects it was raised for.
-->
<script
	lang="ts"
	module
>
	import type { Vector3Tuple } from 'three'

	/** Point size in meters when the host keeps none. */
	export const DEFAULT_POINT_SIZE_M = 0.02

	/** The clouds' axis stood upright when the host keeps none. */
	export const DEFAULT_UP_AXIS: Vector3Tuple = [0, 0, 1]
</script>

<script lang="ts">
	import type { PointCloudObject } from '@viamrobotics/sdk'
	import type { MediaFrameCapture } from '#lib/components/MediaFrame/media-frame-capture.js'

	import { Banner } from '@viamrobotics/prime-ui'
	import { Visualizer } from '@viamrobotics/visualization'
	import { MeasureTool } from '@viamrobotics/visualization/plugins/measure-tool'

	import Inputs from '../PCD/Inputs.svelte'
	import ReleaseWorldOnUnmount from '../PCD/ReleaseWorldOnUnmount.svelte'
	import SceneCapture from '../PCD/SceneCapture.svelte'
	import ObjectPointCloudsView from './ObjectPointCloudsView.svelte'

	interface Props {
		objects: PointCloudObject[]
		/** The object to show alone, by its place in `objects`. `undefined` shows them all. */
		focusedIndex?: number
		/** The bytes of the PCD the objects were cut from, drawn dimmed behind them. */
		backdrop?: Uint8Array
		/** Point size in meters. Bind it to keep the choice while the scene unmounts. */
		pointSize?: number
		/** The clouds' own axis to stand upright. Bind it to keep the choice while the scene unmounts. */
		up?: Vector3Tuple
		/** Set to a function that saves the drawn view as a PNG. Bind it to read it. */
		captureScene?: () => Promise<MediaFrameCapture>
	}

	let {
		objects,
		focusedIndex,
		backdrop,
		pointSize = $bindable(),
		up = $bindable(),
		captureScene = $bindable(),
	}: Props = $props()

	// Kept with the objects it was raised for, so the next response starts without it.
	let parseFailure = $state.raw<{ error: Error; objects: PointCloudObject[] }>()

	const shownPointSize = $derived(pointSize ?? DEFAULT_POINT_SIZE_M)
	const shownUp = $derived(up ?? DEFAULT_UP_AXIS)
	const shownParseError = $derived(
		parseFailure !== undefined && parseFailure.objects === objects ? parseFailure.error : undefined
	)
</script>

<div class="absolute inset-0">
	<!-- Keyboard input is off, so the embedded scene takes no shortcut from the host page. -->
	<Visualizer inputBindingsEnabled={false}>
		<ObjectPointCloudsView
			{objects}
			{focusedIndex}
			{backdrop}
			pointSize={shownPointSize}
			up={shownUp}
			ondrawn={() => {
				parseFailure = undefined
			}}
			onerror={(error) => {
				parseFailure = { error, objects }
			}}
		/>
		<SceneCapture bind:captureScene />
		<MeasureTool />
		<ReleaseWorldOnUnmount />
	</Visualizer>
	{#if shownParseError}
		<!-- Centered, clear of the visualizer's toolbar at the top and its buttons in the corners. -->
		<div class="absolute inset-x-2 top-1/2 z-10 -translate-y-1/2">
			<Banner variant="danger">
				<Banner.Title>{shownParseError.message}</Banner.Title>
			</Banner>
		</div>
	{/if}
	<Inputs
		bind:pointSize={
			() => shownPointSize,
			(next) => {
				pointSize = next
			}
		}
		bind:up={
			() => shownUp,
			(next) => {
				up = next
			}
		}
	/>
</div>
