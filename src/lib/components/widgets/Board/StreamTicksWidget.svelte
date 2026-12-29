<!--
@component
Streams the ticks of one or more digital interrupts with `StreamTicks`, newest first, from the
comma-separated names the person enters. Start is held back while a stream runs and Stop while none
does, and the stream aborts when the widget unmounts or its board changes. It joins no conflict
group, because it writes nothing and runs one stream at a time. It takes no config props. The board
must have each named digital interrupt configured and must support streaming ticks.
-->
<script lang="ts">
	import { TextField } from '@viamrobotics/prime-controls'
	import { StatusDot } from '@viamrobotics/prime-ui'
	import { BoardClient } from '@viamrobotics/sdk'
	import { createResourceClient } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { toError } from '#lib/to-error.js'

	import {
		INTERRUPTS_HINT,
		INTERRUPTS_PLACEHOLDER,
		type KeyedTick,
		MAX_TICKS,
		NANOSECONDS_PER_MILLISECOND,
		type StreamedTick,
		STREAMING_REASON,
		THREE_DIGITS,
		TWO_DIGITS,
	} from './stream-ticks'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const streamingReasonId = $props.id()
	let nextTickKey = 0

	const client = createResourceClient(
		BoardClient,
		() => partID,
		() => resourceName
	)

	const streamState = {
		get error() {
			return streamError
		},
	}

	let interruptNames = $state('')
	let isStreaming = $state(false)
	let streamError = $state<Error | null>(null)
	const STATUS_TEXT = {
		idle: '',
		streaming: 'Streaming',
		ended: 'Stream ended',
		failed: 'Stream failed',
		stopped: 'Stream stopped',
	}

	let phase = $state<keyof typeof STATUS_TEXT>('idle')
	const statusText = $derived(STATUS_TEXT[phase])
	let controller = $state.raw<AbortController>()
	const queue = $state<KeyedTick[]>([])

	const interrupts = $derived(
		interruptNames
			.split(',')
			.map((name) => name.trim())
			.filter((name) => name !== '')
	)

	const canStart = $derived(client.current !== undefined && !isStreaming && interrupts.length > 0)
	const startBlockedReason = $derived.by(() => {
		if (isStreaming) return STREAMING_REASON
		if (interrupts.length === 0) return 'Enter at least one interrupt name.'
		return client.current === undefined ? 'The board is not connected.' : undefined
	})

	const stopBlockedReason = $derived(isStreaming ? undefined : 'No stream is running.')
	const newestFirst = $derived(queue.toReversed())

	// The SDK pushes each tick onto the array it is given, so the sink keys it and keeps the tail.
	function createTickSink(signal: AbortSignal) {
		const sink: StreamedTick[] = []
		sink.push = (...ticks) => {
			if (signal.aborted) return queue.length
			for (const tick of ticks) {
				queue.push({ ...tick, key: nextTickKey })
				nextTickKey += 1
			}

			if (queue.length > MAX_TICKS) queue.splice(0, queue.length - MAX_TICKS)
			return queue.length
		}

		return sink
	}

	function pad(value: number, width: number) {
		return String(value).padStart(width, '0')
	}

	function timeOfDay(nanoseconds: number) {
		const date = new Date(nanoseconds / NANOSECONDS_PER_MILLISECOND)
		const clock = [date.getHours(), date.getMinutes(), date.getSeconds()]
			.map((part) => pad(part, TWO_DIGITS))
			.join(':')

		return `${clock}.${pad(date.getMilliseconds(), THREE_DIGITS)}`
	}

	async function start() {
		const board = client.current
		if (board === undefined || !canStart) return

		const current = new AbortController()
		controller = current
		isStreaming = true
		streamError = null
		phase = 'streaming'
		queue.length = 0

		try {
			await board.streamTicks(
				interrupts,
				createTickSink(current.signal),
				{},
				{ ...board.callOptions, signal: current.signal }
			)
		} catch (error) {
			if (!current.signal.aborted) {
				streamError = toError(error)
			}
		} finally {
			if (controller === current) {
				controller = undefined
				isStreaming = false
				phase = streamError === null ? 'ended' : 'failed'
			}
		}
	}

	function stop() {
		if (stopBlockedReason !== undefined) return
		controller?.abort()
		controller = undefined
		isStreaming = false
		phase = 'stopped'
	}

	$effect(() => {
		void partID
		void resourceName
		return () => controller?.abort()
	})
</script>

<ApiSection
	class="flex-col gap-2"
	method="StreamTicks"
	api={ResourceTriplets.Board}
	mutations={[streamState]}
>
	<TextField
		bind:value={interruptNames}
		label="Digital interrupts"
		placeholder={INTERRUPTS_PLACEHOLDER}
		hint={INTERRUPTS_HINT}
		readonly={isStreaming}
		aria-disabled={isStreaming ? true : undefined}
		aria-describedby={isStreaming ? streamingReasonId : undefined}
	/>
	{#if isStreaming}
		<span
			id={streamingReasonId}
			class="sr-only"
		>
			{STREAMING_REASON}
		</span>
	{/if}
	<div class="flex items-center gap-2">
		<div class="min-w-0 flex-1">
			<StatusLine
				text={statusText}
				isFailure={phase === 'failed'}
			/>
		</div>
		<HeldBack reason={startBlockedReason}>
			{#snippet children(heldBack)}
				<button
					class="button button-dark button-compact"
					type="button"
					{...heldBack}
					onclick={start}
				>
					Start
				</button>
			{/snippet}
		</HeldBack>
		<HeldBack reason={stopBlockedReason}>
			{#snippet children(heldBack)}
				<button
					class="button button-danger button-outline button-compact"
					type="button"
					{...heldBack}
					onclick={stop}
				>
					Stop
				</button>
			{/snippet}
		</HeldBack>
	</div>
	{#if newestFirst.length > 0}
		<ul
			aria-label="Last {MAX_TICKS} ticks, newest first"
			class="flex flex-col gap-1"
		>
			{#each newestFirst as tick (tick.key)}
				<li class="font-roboto-mono flex items-center gap-2 text-xs">
					<span class="min-w-0 flex-1 truncate">{tick.pinName}</span>
					<span class="inline-flex w-10 items-center gap-1">
						<StatusDot
							label="{tick.pinName} level"
							state={tick.high ? 'success' : 'disabled'}
						/>
						{tick.high ? 'High' : 'Low'}
					</span>
					<span class="text-subtle-2 w-24 flex-none text-right">{timeOfDay(tick.time)}</span>
				</li>
			{/each}
		</ul>
	{/if}
</ApiSection>
