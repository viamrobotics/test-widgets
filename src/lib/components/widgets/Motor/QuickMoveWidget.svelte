<script lang="ts">
	import { MotorClient } from '@viamrobotics/sdk'
	import {
		createResourceClient,
		createResourceMutation,
		createResourceQuery,
	} from '@viamrobotics/svelte-sdk'
	import ControlSection from '#lib/components/ControlSection.svelte'
	import { Section, useSectionErrors } from '#lib/components/Section/index.js'

	import { useMotorState } from './motor-state.svelte'
	import QuickMove from './QuickMove.svelte'
	import RpmHold from './RpmHold.svelte'

	interface Props {
		partID: string
		resourceName: string
		/**
		 * The most RPM a send may carry, from the gpio motor config's `max_rpm`, in revolutions per
		 * minute. Applies to the RPM hold of a motor that reports its position. Used only when finite
		 * and above 0. @default undefined
		 */
		maxRpm?: number
		/**
		 * The lowest power fraction the power slider reaches, from the gpio motor config's
		 * `min_power_pct`, a fraction from 0 to 1. Applies to the power hold of a motor that does not
		 * report its position. @default 0
		 */
		minPowerPct?: number
		/**
		 * The highest power fraction the power slider reaches, from the gpio motor config's
		 * `max_power_pct`, a fraction from 0 to 1. Applies to the power hold of a motor that does not
		 * report its position. @default 1
		 */
		maxPowerPct?: number
	}

	const { partID, resourceName, maxRpm, minPowerPct, maxPowerPct }: Props = $props()

	const client = createResourceClient(
		MotorClient,
		() => partID,
		() => resourceName
	)

	const propertiesQuery = createResourceQuery(client, 'getProperties', { refetchInterval: false })
	const setPowerMutation = createResourceMutation(client, 'setPower')
	const setRpmMutation = createResourceMutation(client, 'setRPM')
	const stopMutation = createResourceMutation(client, 'stop')
	// A change of part or resource swaps the guard with it.
	const motionOf = useMotorState(
		() => partID,
		() => resourceName
	)
	const motion = $derived(motionOf().motion)

	const sectionErrors = useSectionErrors(() => ({
		queries: [propertiesQuery],
		mutations: [setPowerMutation, setRpmMutation, stopMutation],
	}))

	// A motor that reports its position holds at a speed, and one that does not holds at a power.
	const reportsPosition = $derived(propertiesQuery.data?.positionReporting === true)

	// The start call of the hold in progress, until it settles. It never rejects.
	let pendingStart: Promise<unknown> | undefined

	const start = (call: () => Promise<unknown>) => {
		const started = motion.run(call)
		pendingStart = started
		void started?.then(() => {
			if (pendingStart === started) pendingStart = undefined
		})
	}

	// A stop sent while the start is in flight could land first, and the start would then keep the motor running.
	const stop = () => {
		const started = pendingStart
		pendingStart = undefined
		if (started === undefined) {
			stopMutation.mutate([], {})
			return
		}
		void started.then(() => {
			stopMutation.mutate([], {})
		})
	}
</script>

{#snippet controls()}
	<Section.Body isLoading={sectionErrors.isLoading}>
		{#if reportsPosition}
			<RpmHold
				{maxRpm}
				setRPM={(rpm) => {
					start(() => setRpmMutation.mutateAsync([rpm]))
				}}
				isBusy={motion.isBusy}
				onRelease={stop}
			/>
		{:else}
			<QuickMove
				{minPowerPct}
				{maxPowerPct}
				setPower={(power) => {
					start(() => setPowerMutation.mutateAsync([power]))
				}}
				isBusy={motion.isBusy}
				onRelease={stop}
			/>
		{/if}
	</Section.Body>
{/snippet}

<ControlSection
	title="Quick move"
	{sectionErrors}
	class="grow flex-col gap-2"
>
	{@render controls()}
</ControlSection>
