<script lang="ts">
	import { Checkbox } from '@viamrobotics/prime-controls'

	import { useMediaFrame } from './media-frame-context'

	interface Props {
		checked: boolean
	}

	let { checked = $bindable() }: Props = $props()

	useMediaFrame('CursorPosition')
</script>

<Checkbox
	bind:checked
	label="Mouse position tooltip"
/>
