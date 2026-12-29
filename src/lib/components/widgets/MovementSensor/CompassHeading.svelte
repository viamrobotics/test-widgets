<script lang="ts">
	import { mdiNavigation } from '@mdi/js'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { formatNumeric } from '#lib/format.js'

	interface Props {
		/** `undefined` before the first value. */
		data: number | undefined
	}

	const { data }: Props = $props()
</script>

<ReadoutRow
	label="Heading"
	value={data === undefined ? undefined : formatNumeric(data)}
	suffix="°"
>
	{#if data !== undefined}
		<svg
			class="ml-auto shrink-0"
			width="24"
			height="24"
			viewBox="0 0 24 24"
			aria-hidden="true"
		>
			<!-- The path turns, not the svg, so the box never widens past the row. -->
			<path
				d={mdiNavigation}
				fill="currentColor"
				transform="rotate({data} 12 12)"
			/>
		</svg>
	{/if}
</ReadoutRow>
