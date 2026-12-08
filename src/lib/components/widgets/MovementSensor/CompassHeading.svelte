<script lang="ts">
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { formatNumeric } from '#lib/format.js'

	interface Props {
		data: number
	}

	const { data }: Props = $props()
</script>

<ReadoutRow
	label="Heading"
	value={formatNumeric(data)}
	suffix="°"
>
	<svg
		class="ml-auto shrink-0"
		width="32"
		height="32"
		fill="none"
		xmlns="http://www.w3.org/2000/svg"
		aria-hidden="true"
	>
		<!-- The drawing turns, not the svg, so the box stays 32 px and never widens past the row. -->
		<g transform="rotate({data} 16 16)">
			<circle
				class="stroke-gray-4 fill-white"
				cx="16"
				cy="16"
				r="15.5"
			/>
			<path
				class="fill-danger-dark"
				d="m16 3 2.6 4.5h-5.2L16 3Z"
			/>
			<path
				class="fill-gray-5"
				d="m29 16-4.5 2.6v-5.2L29 16ZM3 16l4.5 2.6v-5.2L3 16Zm13 13 2.6-4.5h-5.2L16 29Z"
			/>
			<path
				class="fill-danger-dark"
				d="M17.2 10.2h1.2V16h-1.1l-2.7-4v4h-1.2v-5.8h1.1l2.7 3.8v-3.8Z"
			/>
		</g>
	</svg>
</ReadoutRow>
