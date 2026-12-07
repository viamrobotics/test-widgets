<script
	module
	lang="ts"
>
	const BASE_SPRITE_SIZE = 15.5
	const DEFAULT_POINT_SIZE = 0.03
	const INITIAL_CAMERA_ZOOM = 10
</script>

<script lang="ts">
	import { T, useThrelte } from '@threlte/core'
	import { MathUtils, OrthographicCamera, type Vector2, Vector3 } from 'three'
	import { MapControls } from 'three/examples/jsm/controls/MapControls.js'

	import type { MapPose } from './map-pose'
	import type { SceneUpdateEvent } from './scene-update-event'

	import BaseMarker from './base-marker.txt?raw'
	import DestMarker from './destination-marker.txt?raw'
	import Helpers from './Helpers.svelte'
	import { useRaycastClick } from './hooks/useRaycastClick'
	import Marker from './Marker.svelte'
	import MotionPath from './MotionPath.svelte'
	import Points from './Points.svelte'

	interface Props {
		helpers: boolean
		pointcloud: Uint8Array | undefined
		destination: Vector2 | undefined
		basePose?: MapPose | undefined
		motionPath?: Float32Array | undefined
		onclick: (value: Vector3) => void
	}

	const {
		helpers,
		pointcloud,
		basePose = undefined,
		destination,
		motionPath = undefined,
		onclick,
	}: Props = $props()

	const camera = Object.assign(new OrthographicCamera(), { zoom: INITIAL_CAMERA_ZOOM })

	const { renderer, invalidate, dom } = useThrelte()
	useRaycastClick((vec3) => onclick(vec3))

	// Reads `dom` from `useThrelte` at creation.
	const controls = new MapControls(camera, dom)

	let userControlling = $state(false)
	let zoom = $state(camera.zoom)

	function onchange() {
		invalidate()
		zoom = camera.zoom
	}

	function onupdate({ center, radius }: SceneUpdateEvent) {
		if (!userControlling) {
			camera.position.set(center.x, center.y, 1)
			camera.lookAt(center.x, center.y, 0)
			controls.target.set(center.x, center.y, 0)

			const viewHeight = 1
			const viewWidth = viewHeight * 2
			const aspect = renderer.domElement.clientHeight / renderer.domElement.clientWidth
			const aspectInverse = 0.008

			camera.zoom =
				aspect > 1 ? viewHeight / (radius * aspectInverse) : viewWidth / (radius * aspectInverse)

			camera.updateProjectionMatrix()

			zoom = camera.zoom
		}
	}

	const markerScale = $derived(BASE_SPRITE_SIZE / zoom)
</script>

<T
	is={camera}
	makeDefault
	near={0.1}
	far={2}
	zoom={INITIAL_CAMERA_ZOOM}
>
	<T
		is={controls}
		enableRotate={false}
		screenSpacePanning={true}
		{onchange}
		onstart={() => (userControlling = true)}
	/>
</T>

{#if helpers}
	<Helpers />
{/if}

{#if pointcloud}
	<Points
		{pointcloud}
		size={zoom * DEFAULT_POINT_SIZE * window.devicePixelRatio}
		{onupdate}
	/>
{/if}

<Marker
	name="Base marker"
	url={BaseMarker}
	visible={basePose !== undefined}
	position.x={basePose?.x}
	position.y={basePose?.y}
	scale.x={markerScale}
	scale.y={markerScale}
	rotation={MathUtils.degToRad((basePose?.theta ?? 0) - 90)}
/>

<Marker
	name="Destination marker"
	visible={destination !== undefined}
	url={DestMarker}
	position.x={destination?.x}
	position.y={destination?.y}
	scale.x={markerScale}
	scale.y={markerScale}
	center.x={0.5}
	center.y={0.05}
/>

<MotionPath path={motionPath} />
