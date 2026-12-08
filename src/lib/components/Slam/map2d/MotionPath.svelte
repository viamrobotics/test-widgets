<!--
  @component
  Renders a motion plan using thick lines.
  
  Assumes the motion plan is coming in as a Float32Array in the following format:
  Float32Array([x1, y1, x2, y2, x3, y3, ...])

  Units are assumed to be in Meters.
  Must not contain NaN.
-->
<script
	module
	lang="ts"
>
	// Two points of x, y, z each: the fewest LineGeometry can draw.
	const MIN_LINE_COORDINATES = 6
</script>

<script lang="ts">
	import { T } from '@threlte/core'
	import { themeColor } from '@viamrobotics/tailwind-config/theme-color'
	import { Line2 } from 'three/examples/jsm/lines/Line2.js'
	import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js'
	import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js'

	import { RENDER_ORDER } from './render-order'

	interface Props {
		path: Float32Array | undefined
	}

	const { path }: Props = $props()

	// LineMaterial's color setter needs a value, so an unset token falls back to an empty string, which
	// three.js reads as its default white.
	const pathColor = themeColor('--color-power-wire-bright') ?? ''

	function updatePath(xy?: Float32Array) {
		if (xy === undefined) {
			return
		}

		const xyz: number[] = []
		for (let i = 0; i < xy.length - 1; i += 2) {
			const x = xy[i]
			const y = xy[i + 1]
			if (x !== undefined && y !== undefined) {
				xyz.push(x, y, 0)
			}
		}

		// LineGeometry sizes its buffer at (points - 1) * 6, which is negative for no points and
		// throws, so a path under two points draws nothing.
		if (xyz.length < MIN_LINE_COORDINATES) {
			return
		}

		const lineGeometry = new LineGeometry()
		lineGeometry.setPositions(xyz)

		return lineGeometry
	}

	const geometry = $derived(updatePath(path))

	// three.js frees a geometry's GPU buffers only on an explicit dispose.
	$effect(() => {
		const drawn = geometry
		return () => drawn?.dispose()
	})
</script>

{#if geometry}
	<T
		is={Line2}
		renderOrder={RENDER_ORDER.motionPath}
	>
		<T
			is={LineMaterial}
			color={pathColor}
			linewidth={1}
		/>
		<T is={geometry} />
	</T>
{/if}
