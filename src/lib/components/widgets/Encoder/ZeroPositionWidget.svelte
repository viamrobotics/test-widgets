<!--
@component
Shows the live position next to a two-step reset, so a person sees the value they are about to zero. It reads `getProperties` once, then polls `getPosition` for each supported type. An encoder that supports both shows an Angle and a Ticks readout. The reset calls `resetPosition`, arms on the first press, and sends on a confirming second press. It joins the reset conflict group with `Encoder.ResetPosition`, so while a reset is in flight the button is disabled and a press is dropped, never queued. It takes no config props.
-->
<script lang="ts">
	import { EncoderClient, EncoderPositionType } from '@viamrobotics/sdk'
	import {
		createResourceClient,
		createResourceMutation,
		createResourceQuery,
	} from '@viamrobotics/svelte-sdk'
	import ConfirmStep from '#lib/components/ConfirmStep.svelte'
	import ControlSection from '#lib/components/ControlSection.svelte'
	import { createRefetchIntervalStore } from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { Section, useSectionErrors } from '#lib/components/Section/index.js'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { untrack } from 'svelte'

	import { RESET_IN_FLIGHT_REASON } from './encoder-busy-reason'
	import { useEncoderState } from './encoder-state.svelte'
	import Position from './Position.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'encoder/getPosition'
	)

	const client = createResourceClient(
		EncoderClient,
		() => partID,
		() => resourceName
	)

	const propertiesQuery = createResourceQuery(client, 'getProperties', { refetchInterval: false })

	const resetMutation = createResourceMutation(client, 'resetPosition')
	const encoderState = untrack(() => useEncoderState(partID, resourceName))
	const resetGuard = encoderState.reset

	const sectionErrors = useSectionErrors(() => ({
		queries: [propertiesQuery, angleQuery, ticksQuery],
		mutations: [resetMutation],
	}))

	let isArmed = $state(false)

	const isAngleSupported = $derived(propertiesQuery.data?.angleDegreesSupported === true)
	const isTicksSupported = $derived(propertiesQuery.data?.ticksCountSupported === true)

	// A GetPosition request takes one position type, so each supported type polls on its own.
	const angleQuery = createResourceQuery(
		client,
		'getPosition',
		[EncoderPositionType.ANGLE_DEGREES],
		() => ({ enabled: isAngleSupported, refetchInterval: refetchInterval.current })
	)

	const ticksQuery = createResourceQuery(
		client,
		'getPosition',
		[EncoderPositionType.TICKS_COUNT],
		() => ({ enabled: isTicksSupported, refetchInterval: refetchInterval.current })
	)

	const busyReason = $derived(resetGuard.isBusy ? RESET_IN_FLIGHT_REASON : undefined)

	const readouts = $derived.by(() => {
		if (isAngleSupported && isTicksSupported) {
			return [
				{ label: 'Angle', data: angleQuery.data },
				{ label: 'Ticks', data: ticksQuery.data },
			]
		}

		if (isTicksSupported) return [{ label: 'Position', data: ticksQuery.data }]
		return [{ label: 'Position', data: angleQuery.data }]
	})

	// A refetch ignores `enabled`, so only a supported type is read again.
	const supportedQueries = $derived([
		...(isAngleSupported ? [angleQuery] : []),
		...(isTicksSupported ? [ticksQuery] : []),
	])

	// A failed properties read never enables a position read, so Refresh must retry it too.
	const polledQueries = $derived([propertiesQuery, ...supportedQueries])

	function refetchPositions() {
		for (const query of supportedQueries) void query.refetch()
	}

	function reset() {
		const outcome = encoderState.runReset(() => resetMutation.mutateAsync([]))
		void outcome?.then((result) => {
			if (result === 'succeeded') refetchPositions()
		})

		return outcome
	}

	const isResetFailureShown = $derived(
		!resetGuard.isBusy && !isArmed && encoderState.lastResetOutcome === 'failed'
	)

	const statusText = $derived.by(() => {
		if (resetGuard.isBusy) return 'Resetting to zero.'
		if (isArmed) return 'Confirm to zero.'
		if (isResetFailureShown) return 'Reset failed'
		return ''
	})
</script>

<div class="@container flex min-w-0 grow flex-col">
	<ControlSection
		title="Zero position"
		class="min-w-0 grow flex-col gap-2"
		{sectionErrors}
	>
		<!-- Reset to zero needs no read, so the body stays drawn and pressable on the first load. -->
		<Section.Body
			isLoading={sectionErrors.isLoading}
			skeleton
		>
			<div class="flex w-full min-w-0 grow flex-col gap-2">
				<div class="flex min-w-0 flex-col gap-2 @2xl:flex-row @2xl:items-center">
					<div class="flex min-w-0 flex-col gap-1 @2xl:flex-1 @2xl:flex-row @2xl:gap-2">
						{#each readouts as readout (readout.label)}
							<div class="min-w-0 @2xl:flex-1">
								<Position
									label={readout.label}
									data={readout.data}
								/>
							</div>
						{/each}
					</div>
					<div class="flex min-w-0 items-center gap-2">
						<div class="min-w-0 flex-1 @2xl:w-28 @2xl:flex-none @2xl:text-right">
							<StatusLine
								text={statusText}
								isFailure={isResetFailureShown}
							/>
						</div>
						<ConfirmStep
							bind:isArmed
							label="Reset to zero"
							confirmLabel="Confirm reset"
							isConfirmRequired
							blockedReason={busyReason}
							onconfirm={reset}
						/>
					</div>
				</div>
				<div class="mt-auto">
					<RefetchController
						{refetchInterval}
						queries={polledQueries}
					/>
				</div>
			</div>
		</Section.Body>
	</ControlSection>
</div>
