<!--
@component
Reads the last event of each control with `getEvents` and shows its type, value, and time. It polls once a second and draws its own Pause, Refresh, and rate controls. It is a read, so it joins no conflict group and stays live. It takes no config props.
-->
<script
	lang="ts"
	module
>
	const BUTTON_CONTROL_PREFIX = 'Button'
	const PRESSED_VALUE = 1
	const CLOCK_LOCALE = 'en-GB'
	const MILLISECOND_DIGITS = 3
	const CLOCK_FORMAT: Intl.DateTimeFormatOptions = {
		hour: '2-digit',
		minute: '2-digit',
		second: '2-digit',
		hour12: false,
	}
</script>

<script lang="ts">
	import { StatusDot } from '@viamrobotics/prime-ui'
	import { InputControllerClient, type InputControllerEvent } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { MISSING_VALUE } from '#lib/components/missing-value.js'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { createRefetchIntervalStore } from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import { MILLISECONDS_PER_SECOND, NANOSECONDS_PER_MILLISECOND } from './input-event-time'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		InputControllerClient,
		() => partID,
		() => resourceName
	)

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'input-controller/getEvents'
	)

	const eventsQuery = createResourceQuery(client, 'getEvents', () => ({
		refetchInterval: refetchInterval.current,
	}))

	const sortedEvents = $derived(
		eventsQuery.data?.toSorted((a, b) => a.control.localeCompare(b.control))
	)

	const hasEvents = $derived(sortedEvents !== undefined && sortedEvents.length > 0)

	function isButton(event: InputControllerEvent) {
		return event.control.startsWith(BUTTON_CONTROL_PREFIX)
	}

	function valueLabel(event: InputControllerEvent) {
		if (!isButton(event)) return String(event.value)
		return event.value === PRESSED_VALUE ? 'Pressed' : 'Released'
	}

	function timeLabel(event: InputControllerEvent) {
		if (event.time === undefined) return MISSING_VALUE
		const millis =
			Number(event.time.seconds) * MILLISECONDS_PER_SECOND +
			event.time.nanos / NANOSECONDS_PER_MILLISECOND
		const date = new Date(millis)
		const clock = date.toLocaleTimeString(CLOCK_LOCALE, CLOCK_FORMAT)
		return `${clock}.${String(date.getMilliseconds()).padStart(MILLISECOND_DIGITS, '0')}`
	}
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="GetEvents"
	api={ResourceTriplets.InputController}
	queries={[eventsQuery]}
>
	{#if !hasEvents}
		<ReadoutRow
			label="Events"
			value={undefined}
		/>
	{:else if sortedEvents !== undefined}
		<dl class="font-roboto-mono flex flex-col gap-y-2 text-xs">
			{#each sortedEvents as event (event.control)}
				<div class="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
					<dt class="text-default w-28 shrink-0 font-medium wrap-break-word">
						{event.control}
					</dt>
					<dd class="flex min-w-0 flex-1">
						<span class="readout font-roboto-mono inline-flex items-center gap-2">
							{#if isButton(event)}
								<StatusDot
									label={valueLabel(event)}
									state={event.value === PRESSED_VALUE ? 'success' : 'disabled'}
									aria-hidden="true"
								/>
							{/if}
							<span class="readout-value">{valueLabel(event)}</span>
						</span>
					</dd>
					<dd class="text-subtle-2 font-public-sans flex min-w-0 basis-full flex-wrap gap-x-2">
						<span class="min-w-0 wrap-anywhere">{event.event}</span>
						<span class="ml-auto tabular-nums">{timeLabel(event)}</span>
					</dd>
				</div>
			{/each}
		</dl>
	{/if}
	<div class="mt-auto">
		<RefetchController
			{refetchInterval}
			queries={[eventsQuery]}
		/>
	</div>
</ApiSection>
