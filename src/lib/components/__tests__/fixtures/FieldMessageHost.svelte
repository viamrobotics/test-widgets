<script lang="ts">
	import type { FieldState } from '@viamrobotics/prime-ui'

	import { mdiBackupRestore } from '@mdi/js'
	import { NumberField } from '@viamrobotics/prime-controls'

	import FieldMessage from '../../FieldMessage.svelte'

	interface Props {
		message?: string
		state?: FieldState
	}

	const { message, state: fieldState }: Props = $props()

	let value = $state<number>()
	let neighborValue = $state<number>()
</script>

<div
	class="field-grid w-100 gap-y-2"
	data-testid="grid"
>
	<NumberField
		label="Neighbor with a long label"
		bind:value={neighborValue}
	/>
	<FieldMessage
		{message}
		state={fieldState}
	>
		{#snippet children(field)}
			<NumberField
				label="Pin"
				hint="The board's pin number."
				bind:value
				state={fieldState}
				clearable
				action={{ icon: mdiBackupRestore, label: 'Reset Pin', onclick: () => {} }}
				{...field}
			/>
		{/snippet}
	</FieldMessage>
</div>
