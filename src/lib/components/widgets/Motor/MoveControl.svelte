<!--
@component
Moves the motor a set number of revolutions with `goFor` or to a position with `goTo`, and re-zeroes it with `resetZeroPosition`. It needs a motor that reports its position, and says so when the motor does not. All three calls join the `motion` conflict group, so one in flight holds back the others. It takes `maxRpm` to cap the RPM field.
-->
<script
	module
	lang="ts"
>
	const RELATIVE_MODE = 'relative'
	const ABSOLUTE_MODE = 'absolute'
	const MODE_ITEMS = [
		{ value: RELATIVE_MODE, label: 'Relative' },
		{ value: ABSOLUTE_MODE, label: 'Absolute' },
	]

	const DEFAULT_DISTANCE = 1
	const DISTANCE_STEP = 0.1
	const ZERO_OFFSET = 0
	const NO_POSITION_MESSAGE = 'This motor does not report its position.'
</script>

<script lang="ts">
	import { mdiPlayCircleOutline } from '@mdi/js'
	import { NumberField, ToggleButtons } from '@viamrobotics/prime-controls'
	import { FieldStates, Icon } from '@viamrobotics/prime-ui'
	import { MotorClient } from '@viamrobotics/sdk'
	import {
		createResourceClient,
		createResourceMutation,
		createResourceQuery,
	} from '@viamrobotics/svelte-sdk'
	import ControlSection from '#lib/components/ControlSection.svelte'
	import FieldMessage from '#lib/components/FieldMessage.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import { Section, useSectionErrors } from '#lib/components/Section/index.js'
	import StatusLine from '#lib/components/StatusLine.svelte'

	import { DEFAULT_RPM } from './default-rpm'
	import { MOTION_BUSY_REASON } from './motion-busy-reason'
	import { useMotorState } from './motor-state'
	import { readValidRpm } from './read-valid-rpm'
	import RpmField from './RpmField.svelte'

	interface Props {
		partID: string
		resourceName: string
		/**
		 * The most RPM a send may carry, from the gpio motor config's `max_rpm`, in revolutions per
		 * minute. The RPM field caps at it, and a value over it is flagged and not sent. Used only
		 * when finite and above 0. @default undefined
		 */
		maxRpm?: number
	}

	const { partID, resourceName, maxRpm }: Props = $props()

	const client = createResourceClient(
		MotorClient,
		() => partID,
		() => resourceName
	)

	const propertiesQuery = createResourceQuery(client, 'getProperties', { refetchInterval: false })
	const goForMutation = createResourceMutation(client, 'goFor')
	const goToMutation = createResourceMutation(client, 'goTo')
	const resetZeroMutation = createResourceMutation(client, 'resetZeroPosition')
	// A change of part or resource swaps the guard with it.
	const motionOf = useMotorState(
		() => partID,
		() => resourceName
	)

	const sectionErrors = useSectionErrors(() => ({
		queries: [propertiesQuery],
		mutations: [goForMutation, goToMutation, resetZeroMutation],
	}))

	let mode = $state(RELATIVE_MODE)
	let distance = $state<number | undefined>(DEFAULT_DISTANCE)
	let rpm = $state<number | undefined>(DEFAULT_RPM)
	// What the last move or zero reset came to. The pending text below shows while a call is in flight.
	let lastOutcome = $state({ text: '', isFailure: false })

	const motion = $derived(motionOf().motion)

	const hasNoPosition = $derived(propertiesQuery.data?.positionReporting === false)

	// An empty field is `undefined`, so it holds back the move.
	const validDistance: number | undefined = $derived(
		distance !== undefined && Number.isFinite(distance) ? distance : undefined
	)

	const validRpm: number | undefined = $derived(readValidRpm(rpm, maxRpm))

	const isMovePending = $derived(goForMutation.isPending || goToMutation.isPending)

	const moveBlockedReason = $derived(
		mode === RELATIVE_MODE
			? "Enter the revolutions to turn and an RPM within the motor's limit."
			: "Enter a target position and an RPM within the motor's limit."
	)

	const moveReason = $derived.by(() => {
		if (motion.isBusy) return MOTION_BUSY_REASON
		if (validDistance === undefined || validRpm === undefined) return moveBlockedReason
		return undefined
	})

	const resetZeroReason = $derived(motion.isBusy ? MOTION_BUSY_REASON : undefined)

	const moveLabel = $derived(mode === RELATIVE_MODE ? 'Go for' : 'Go to')
	const distanceLabel = $derived(mode === RELATIVE_MODE ? 'Revolutions' : 'Target position')
	const distanceHint = $derived(
		mode === RELATIVE_MODE
			? 'Number of revolutions the motor will run for. Positive is forward, negative is backward.'
			: 'Target position the motor will turn to in revolutions from home/zero.'
	)

	const distanceError = $derived(
		mode === RELATIVE_MODE
			? 'Enter the number of revolutions to turn.'
			: 'Enter the target position in revolutions.'
	)

	const moveStatus = $derived.by(() => {
		if (goForMutation.isPending && goForMutation.variables !== undefined) {
			const [pendingRpm, revolutions] = goForMutation.variables
			return `Moving ${revolutions} rev at ${pendingRpm} RPM`
		}

		if (goToMutation.isPending && goToMutation.variables !== undefined) {
			const [pendingRpm, position] = goToMutation.variables
			return `Moving to ${position} rev at ${pendingRpm} RPM`
		}

		return ''
	})

	const status = $derived(moveStatus === '' ? lastOutcome : { text: moveStatus, isFailure: false })

	async function move() {
		if (moveReason !== undefined || validDistance === undefined || validRpm === undefined) return
		const rpmToSend = validRpm
		const distanceToSend = validDistance
		const isRelative = mode === RELATIVE_MODE
		const outcome = await motion.run(() => {
			lastOutcome = { text: '', isFailure: false }
			return isRelative
				? goForMutation.mutateAsync([rpmToSend, distanceToSend])
				: goToMutation.mutateAsync([rpmToSend, distanceToSend])
		})

		if (outcome === undefined) return
		if (outcome === 'failed') {
			lastOutcome = { text: 'Move failed', isFailure: true }
			return
		}

		const target = isRelative ? `${distanceToSend} rev` : `to ${distanceToSend} rev`
		lastOutcome = { text: `Moved ${target} at ${rpmToSend} RPM`, isFailure: false }
	}

	async function resetZero() {
		if (resetZeroReason !== undefined) return
		const outcome = await motion.run(() => {
			lastOutcome = { text: '', isFailure: false }
			return resetZeroMutation.mutateAsync([ZERO_OFFSET])
		})

		if (outcome === undefined) return
		lastOutcome = {
			text: outcome === 'succeeded' ? 'Zero set' : 'Set as zero failed',
			isFailure: outcome !== 'succeeded',
		}
	}
</script>

{#snippet controls()}
	<Section.Body isLoading={sectionErrors.isLoading}>
		{#if hasNoPosition}
			<p class="text-subtle-1 text-xs">{NO_POSITION_MESSAGE}</p>
		{:else}
			<div class="field-grid w-full min-w-0 gap-y-2">
				<ToggleButtons
					bind:value={mode}
					label="Mode"
					items={MODE_ITEMS}
				/>
				<FieldMessage
					message={validDistance === undefined ? distanceError : undefined}
					state={validDistance === undefined ? FieldStates.Error : undefined}
				>
					{#snippet children(field)}
						<NumberField
							bind:value={distance}
							label={distanceLabel}
							hint={distanceHint}
							suffix="rev"
							step={DISTANCE_STEP}
							state={validDistance === undefined ? FieldStates.Error : undefined}
							clearable
							{...field}
						/>
					{/snippet}
				</FieldMessage>
				<RpmField
					bind:value={rpm}
					hint="Speed in revolutions per minute. The sign of the revolutions or the target sets the direction."
					{maxRpm}
				/>
				<div class="flex items-center gap-2">
					<div class="min-w-0 flex-1">
						<StatusLine
							text={status.text}
							isFailure={status.isFailure}
						/>
					</div>
					<HeldBack reason={resetZeroReason}>
						{#snippet children(heldBack)}
							<button
								class="button button-dark button-compact"
								type="button"
								{...heldBack}
								onclick={resetZero}
							>
								Set as zero
							</button>
						{/snippet}
					</HeldBack>
					<HeldBack reason={moveReason}>
						{#snippet children(heldBack)}
							<button
								class="button button-dark button-compact"
								type="button"
								{...heldBack}
								onclick={move}
							>
								{#if isMovePending}
									<!-- As wide as the icon it replaces, so the buttons keep their place. -->
									<span
										class="progress-dots w-3.5 justify-center"
										aria-hidden="true"
									></span>
								{:else}
									<Icon
										icon={mdiPlayCircleOutline}
										size="sm"
									/>
								{/if}
								{moveLabel}
							</button>
						{/snippet}
					</HeldBack>
				</div>
			</div>
		{/if}
	</Section.Body>
{/snippet}

<ControlSection
	title="Move"
	class="flex-col gap-2"
	{sectionErrors}
>
	{@render controls()}
</ControlSection>
