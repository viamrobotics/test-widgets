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
		width="32"
		height="32"
		fill="none"
		xmlns="http://www.w3.org/2000/svg"
		aria-hidden="true"
		class="ml-auto shrink-0"
	>
		<!-- The drawing turns, not the svg, so the box stays 32 px and never widens past the row. -->
		<g transform="rotate({data} 16 16)">
			<circle
				cx="16"
				cy="16"
				r="15.5"
				class="stroke-gray-4 fill-white"
			/>
			<path
				d="m16 3 2.6 4.5h-5.2L16 3Z"
				class="fill-danger-dark"
			/>
			<path
				d="m29 16-4.5 2.6v-5.2L29 16ZM3 16l4.5 2.6v-5.2L3 16Zm13 13 2.6-4.5h-5.2L16 29Z"
				class="fill-gray-5"
			/>
			<path
				d="M17.2 10.2h1.2V16h-1.1l-2.7-4v4h-1.2v-5.8h1.1l2.7 3.8v-3.8Z"
				class="fill-danger-dark"
			/>
		</g>
	</svg>
</ReadoutRow>
