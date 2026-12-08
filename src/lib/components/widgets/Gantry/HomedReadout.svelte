<script lang="ts">
	import { StatusDot } from '@viamrobotics/prime-ui'

	interface Props {
		/** The last Home call's result. Undefined until Home has returned in this session. */
		isHomed: boolean | undefined
	}

	const { isHomed }: Props = $props()

	const labelId = $props.id()
</script>

<div class="flex min-w-0 items-center gap-2">
	<span
		id={labelId}
		class="control-label"
	>
		Homed
	</span>
	<span
		aria-labelledby={labelId}
		class="readout font-roboto-mono inline-flex items-center gap-2"
		role="group"
	>
		{#if isHomed === undefined}
			-
		{:else}
			<StatusDot
				label={isHomed ? 'Homed' : 'Not homed'}
				state={isHomed ? 'success' : 'disabled'}
			/>
			{isHomed ? 'Yes' : 'No'}
		{/if}
	</span>
</div>
