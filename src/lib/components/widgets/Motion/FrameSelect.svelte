<script lang="ts">
	import { Select } from '@viamrobotics/prime-controls'

	interface Props {
		value: string
		options: string[]
		label: string
	}

	let { value = $bindable(), options, label }: Props = $props()

	const items = $derived(options.map((name) => ({ value: name, label: name })))
</script>

<Select
	bind:value
	{label}
	{items}
	placeholder="Select a frame…"
/>
