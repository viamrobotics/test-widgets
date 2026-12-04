<script lang="ts">
	import { Checkbox } from '@viamrobotics/prime-controls'

	import { useMediaFrame } from './media-frame-context.svelte'

	interface Props {
		checked: boolean
	}

	let { checked = $bindable() }: Props = $props()

	useMediaFrame('CursorPosition')
</script>

<Checkbox
	label="Mouse position tooltip"
	bind:checked
/>
