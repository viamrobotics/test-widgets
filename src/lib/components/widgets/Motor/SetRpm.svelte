<script
	module
	lang="ts"
>
	const RPM_ERROR = 'Enter a speed in RPM.'
</script>

<script lang="ts">
	import { mdiPlayCircleOutline } from '@mdi/js'
	import { NumberField } from '@viamrobotics/prime-controls'
	import { Hint, Icon } from '@viamrobotics/prime-ui'
	import HeldBack from '#lib/components/HeldBack.svelte'

	import { MOTION_BUSY_REASON } from './motion-busy-reason'

	interface Props {
		/** True while another motion call is in flight, which holds back Set RPM. @default false */
		isBusy?: boolean
		setRPM: (_: number) => void
	}

	const { setRPM, isBusy = false }: Props = $props()

	const rpmErrorId = $props.id()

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

	// The error under the field already shows the blocked sentence, so the button points at it.
	const heldBackReasonId = $derived(isBusy || validRpm !== undefined ? undefined : rpmErrorId)

	function execute() {
		if (heldBackReason !== undefined || validRpm === undefined) return
		setRPM(validRpm)
	}
</script>

<div class="flex w-full flex-col gap-1">
	<div class="flex w-full flex-wrap items-end gap-2">
		<NumberField
			bind:value={rpm}
			label="RPM"
			class="min-w-40 flex-1"
			hint="Speed in revolutions per minute."
			state={validRpm === undefined ? 'error' : undefined}
			clearable
			aria-describedby={validRpm === undefined ? rpmErrorId : undefined}
		/>
		<div class="ml-auto">
			<HeldBack
				reason={heldBackReason}
				reasonId={heldBackReasonId}
			>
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
	{#if validRpm === undefined}
		<Hint
			id={rpmErrorId}
			state="error"
		>
			{RPM_ERROR}
		</Hint>
	{/if}
</div>
