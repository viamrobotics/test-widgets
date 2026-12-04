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

	interface Props {
		partID: string
		resourceName: string
	}

	interface StreamedTick {
		pinName: string
		high: boolean
		time: number
	}

	interface KeyedTick extends StreamedTick {
		key: number
	}

	const { partID, resourceName }: Props = $props()

	const INTERRUPTS_PLACEHOLDER = 'd1, d2'
	const INTERRUPTS_HINT = 'Separate names with commas'
	const STREAMING_REASON = 'A stream is already running.'
	const MAX_TICKS = 20
	const NANOSECONDS_PER_MILLISECOND = 1_000_000
	const TWO_DIGITS = 2
	const THREE_DIGITS = 3

	const client = createResourceClient(
		BoardClient,
		() => partID,
		() => resourceName
	)

	let interruptNames = $state('')
	let isStreaming = $state(false)
	let streamError = $state<Error | null>(null)
	let statusText = $state('')
	let controller = $state.raw<AbortController>()
	let nextTickKey = 0
	const queue = $state<KeyedTick[]>([])

	const streamState = {
		get error() {
			return streamError
		},
	}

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
	const createTickSink = (signal: AbortSignal) => {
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

	const pad = (value: number, width: number) => String(value).padStart(width, '0')

	const timeOfDay = (nanoseconds: number) => {
		const date = new Date(nanoseconds / NANOSECONDS_PER_MILLISECOND)
		const clock = [date.getHours(), date.getMinutes(), date.getSeconds()]
			.map((part) => pad(part, TWO_DIGITS))
			.join(':')
		return `${clock}.${pad(date.getMilliseconds(), THREE_DIGITS)}`
	}

	const start = async () => {
		const board = client.current
		if (board === undefined || !canStart) return

		const current = new AbortController()
		controller = current
		isStreaming = true
		streamError = null
		statusText = 'Streaming'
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
				statusText = streamError === null ? 'Stream ended' : 'Stream failed'
			}
		}
	}

	const stop = () => {
		if (stopBlockedReason !== undefined) return
		controller?.abort()
		controller = undefined
		isStreaming = false
		statusText = 'Stream stopped'
	}

	$effect(() => {
		void partID
		void resourceName
		return () => controller?.abort()
	})

	const streamingReasonId = $props.id()
</script>

<ApiSection
	class="flex-col gap-2"
	method="StreamTicks"
	api={ResourceTriplets.Board}
	mutations={[streamState]}
>
	<TextField
		label="Digital interrupts"
		placeholder={INTERRUPTS_PLACEHOLDER}
		hint={INTERRUPTS_HINT}
		readonly={isStreaming}
		aria-disabled={isStreaming ? true : undefined}
		aria-describedby={isStreaming ? streamingReasonId : undefined}
		bind:value={interruptNames}
	/>
	{#if isStreaming}
		<span
			id={streamingReasonId}
			class="sr-only">{STREAMING_REASON}</span
		>
	{/if}
	<div class="flex items-center gap-2">
		<HeldBack reason={startBlockedReason}>
			{#snippet children(heldBack)}
				<button
					type="button"
					class="button button-dark button-compact"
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
					type="button"
					class="button button-compact"
					{...heldBack}
					onclick={stop}
				>
					Stop
				</button>
			{/snippet}
		</HeldBack>
	</div>
	<StatusLine text={statusText} />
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
							state={tick.high ? 'success' : 'disabled'}
							label="{tick.pinName} level"
						/>
						{tick.high ? 'High' : 'Low'}
					</span>
					<span class="text-subtle-2 w-24 flex-none text-right">{timeOfDay(tick.time)}</span>
				</li>
			{/each}
		</ul>
	{/if}
</ApiSection>
