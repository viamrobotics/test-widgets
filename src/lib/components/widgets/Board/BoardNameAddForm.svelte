<!--
@component
A board control's add field: a name field and Add. The draft clears once `onadd` accepts it, and
stays when `onadd` rejects it.
-->
<script lang="ts">
	import { TextField } from '@viamrobotics/prime-controls'

	interface Props {
		label: string
		placeholder: string
		/** The Add button's accessible name, such as "Add pin". */
		addLabel: string
		/** Returns whether the name was added. */
		onadd: (draft: string) => boolean
	}

	const { label, placeholder, addLabel, onadd }: Props = $props()

	let draft = $state('')
</script>

<form
	class="flex flex-wrap items-center gap-x-2 gap-y-1"
	onsubmit={(event) => {
		event.preventDefault()
		if (onadd(draft)) draft = ''
	}}
>
	<TextField
		bind:value={draft}
		{label}
		class="min-w-40 flex-1"
		{placeholder}
	/>
	<button
		aria-label={addLabel}
		class="button button-compact"
		type="submit"
	>
		Add
	</button>
</form>
