<!--
  @component
  Helpers for orienting the user spacially within a map.
  Contains a grid and axes, with small grid spaces placed at 1m.
-->
<script lang="ts">
	import { Grid } from '@threlte/extras'
	import { themeColor } from '@viamrobotics/tailwind-config/theme-color'

	import type { AxesColors } from '../../Three/axes-colors'

	import { AxesHelper } from '../../Three'
	import { MAP_COLOR_TOKENS } from './map-color-tokens'
	import { RENDER_ORDER } from './render-order'

	const axesColors: AxesColors = [
		themeColor(MAP_COLOR_TOKENS.xAxis) ?? '',
		themeColor(MAP_COLOR_TOKENS.yAxis) ?? '',
		themeColor(MAP_COLOR_TOKENS.zAxis) ?? '',
	]
</script>

<Grid
	infiniteGrid
	fadeDistance={150}
	renderOrder={RENDER_ORDER.grid}
	rotation.x={Math.PI / 2}
	cellColor={themeColor(MAP_COLOR_TOKENS.gridCell)}
	sectionColor={themeColor(MAP_COLOR_TOKENS.gridSection)}
	sectionThickness={1.5}
	position.z={-0.1}
/>

<AxesHelper
	length={10_000}
	{axesColors}
/>

<AxesHelper
	rotation.z={Math.PI}
	length={10_000}
	{axesColors}
/>
