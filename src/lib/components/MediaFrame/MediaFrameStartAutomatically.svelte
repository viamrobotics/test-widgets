<script lang="ts">
	import { Checkbox } from '@viamrobotics/prime-controls'

	import { useMediaFrame } from './media-frame-context'

	interface Props {
		checked: boolean
	}

	let { checked = $bindable() }: Props = $props()

	useMediaFrame('StartAutomatically')
</script>

<Checkbox
	bind:checked
	label="Start feed automatically"
/>
