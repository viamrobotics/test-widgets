<script lang="ts">
	import { createRawSnippet } from 'svelte'

	import ReadoutRow from '../../ReadoutRow.svelte'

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
</div>
