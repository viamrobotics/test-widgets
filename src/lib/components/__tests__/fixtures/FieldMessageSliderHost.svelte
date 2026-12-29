<script lang="ts">
	import { Slider } from '@viamrobotics/prime-controls'
	import { FieldStates } from '@viamrobotics/prime-ui'

	import FieldMessage from '../../FieldMessage.svelte'

	interface Props {
		message: string
	}

	const { message }: Props = $props()

	let value = $state(5)
</script>

<div class="field-grid w-100">
	<FieldMessage
		{message}
		state={FieldStates.Error}
	>
		{#snippet children(field)}
			<Slider
				label="Power"
				bind:value
				min={0}
				max={1}
				state={FieldStates.Error}
				{...field}
			/>
		{/snippet}
	</FieldMessage>
</div>
