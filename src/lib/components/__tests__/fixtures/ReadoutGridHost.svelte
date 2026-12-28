<script lang="ts">
	import { createRawSnippet } from 'svelte'

	import ReadoutRow from '../../ReadoutRow.svelte'

	interface Props {
		hintedLabel?: string
	}

	const { hintedLabel = 'Fix quality' }: Props = $props()

	const copyButton = createRawSnippet(() => ({ render: () => '<button>Copy</button>' }))
</script>

<div class="field-grid w-100 gap-y-1">
	<ReadoutRow
		label="Rate"
		value="48000"
	/>
	<ReadoutRow
		label="Internal state file type"
		value="pbstream"
		children={copyButton}
	/>
	<ReadoutRow
		label={hintedLabel}
		value="4"
		hint="0 is no fix, 4 is a fixed solution"
	/>
</div>
