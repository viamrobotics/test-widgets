<!--
  @component
  A user legend for the SLAM map axes, in the colors the map's axes helper draws. It sits inside
  the map's legend panel, which names the group.
-->
<script lang="ts">
	import { MAP_COLOR_TOKENS } from './map-color-tokens'
</script>

<div class="flex flex-wrap items-center gap-x-3 gap-y-1">
	<span class="inline-flex items-center gap-1">
		<span
			aria-hidden="true"
			class="size-2 rounded-full"
			style:background-color="var({MAP_COLOR_TOKENS.xAxis})"
		></span>
		<span class="text-subtle-1 text-xs">x axis</span>
	</span>
	<span class="inline-flex items-center gap-1">
		<span
			aria-hidden="true"
			class="size-2 rounded-full"
			style:background-color="var({MAP_COLOR_TOKENS.yAxis})"
		></span>
		<span class="text-subtle-1 text-xs">y axis</span>
	</span>
</div>
