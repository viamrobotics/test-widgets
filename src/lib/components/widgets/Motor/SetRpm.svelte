<script
	module
	lang="ts"
>
	const RPM_ERROR = 'Enter a speed in RPM.'
</script>

<script lang="ts">
	import { mdiPlayCircleOutline } from '@mdi/js'
	import { NumberField } from '@viamrobotics/prime-controls'
	import { FieldStates, Icon } from '@viamrobotics/prime-ui'
	import FieldMessage from '#lib/components/FieldMessage.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'

	import { MOTION_BUSY_REASON } from './motion-busy-reason'

	interface Props {
		/** True while another motion call is in flight, which holds back Set RPM. @default false */
		isBusy?: boolean
		setRPM: (_: number) => void
	}

	const { setRPM, isBusy = false }: Props = $props()

	let rpm = $state<number | undefined>(20)

	// An empty field is `undefined`, so it holds back Set RPM.
	const validRpm: number | undefined = $derived(
		rpm !== undefined && Number.isFinite(rpm) ? rpm : undefined
	)

	const heldBackReason = $derived.by(() => {
		if (isBusy) return MOTION_BUSY_REASON
		if (validRpm === undefined) return RPM_ERROR
		return undefined
	})

	function execute() {
		if (heldBackReason !== undefined || validRpm === undefined) return
		setRPM(validRpm)
	}
</script>

<div class="flex w-full flex-wrap items-end gap-2">
	<FieldMessage
		class="min-w-40 flex-1"
		message={validRpm === undefined ? RPM_ERROR : undefined}
		state={validRpm === undefined ? FieldStates.Error : undefined}
	>
		{#snippet children(field)}
			<NumberField
				bind:value={rpm}
				label="RPM"
				hint="Speed in revolutions per minute."
				state={validRpm === undefined ? FieldStates.Error : undefined}
				clearable
				{...field}
			/>
		{/snippet}
	</FieldMessage>
	<div class="ml-auto">
		<HeldBack reason={heldBackReason}>
			{#snippet children(heldBack)}
				<button
					class="button button-dark button-compact"
					type="button"
					{...heldBack}
					onclick={execute}
				>
					<Icon icon={mdiPlayCircleOutline} />
					Set RPM
				</button>
			{/snippet}
		</HeldBack>
	</div>
</div>
