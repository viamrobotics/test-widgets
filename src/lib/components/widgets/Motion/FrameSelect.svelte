<script lang="ts">
	import { Select } from '@viamrobotics/prime-controls'

	interface Props {
		value: string
		options: string[]
		label: string
		onChange: (value: string) => void
	}

	const { value, options, label, onChange }: Props = $props()

	const items = $derived(options.map((name) => ({ value: name, label: name })))
</script>

<Select
	{items}
	{label}
	placeholder="Select a frame…"
	bind:value={() => value, onChange}
/>
