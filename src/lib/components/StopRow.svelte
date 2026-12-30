<!--
@component
A resource's Stop button. "Stop failed" floats under it when the last press failed, so a failure
never moves the layout. The next press, Escape, or a press elsewhere closes it, and the section's
heading keeps the error. The button shows a press being sent and still takes another, since a stop
always sends. A screen reader hears each step. Only the newest of several overlapping presses counts.

```svelte
<StopRow onstop={() => stopMutation.mutateAsync([])} />
```
-->
<script lang="ts">
	import { Tooltip } from '@viamrobotics/prime-ui'

	import StatusLine from './StatusLine.svelte'
	import StopButton from './StopButton.svelte'

	interface Props {
		/** Sends the stop. A rejection shows "Stop failed", and the section carries the error itself. */
		onstop: () => Promise<unknown>
	}

	const { onstop }: Props = $props()

	const STATUS_TEXT = {
		idle: '',
		sending: 'Stopping',
		sent: 'Stop sent',
		failed: 'Stop failed',
	}

	// prime-ui's `Tooltip.Content` hands its other props to the bits-ui content, which takes `align`.
	const LEFT_EDGES_MEET = { align: 'start' }

	let latestPress = 0
	let phase = $state<keyof typeof STATUS_TEXT>('idle')

	let buttonBox = $state<HTMLDivElement>()
	let isFailureOpen = $state(false)

	async function stop() {
		latestPress += 1
		const press = latestPress
		phase = 'sending'
		isFailureOpen = false
		try {
			await onstop()
			if (press === latestPress) phase = 'sent'
		} catch {
			if (press !== latestPress) return
			phase = 'failed'
			isFailureOpen = true
		}
	}
</script>

<!-- As wide as the "Stop" heading with an error count, so the count never moves a Stop at a right edge. -->
<div class="flex min-w-25 items-center gap-2">
	<div bind:this={buttonBox}>
		<StopButton
			isSending={phase === 'sending'}
			onstop={() => {
				void stop()
			}}
		/>
	</div>
	<div class="min-w-0 flex-1">
		<StatusLine
			text={STATUS_TEXT[phase]}
			isSpokenOnly
		/>
	</div>
</div>
<!-- No trigger, so neither a hover opens it nor the pointer leaving the button closes it. -->
<Tooltip bind:open={isFailureOpen}>
	<Tooltip.Content
		anchor={buttonBox}
		side="bottom"
		{...LEFT_EDGES_MEET}
	>
		<!-- The status line already says it to a screen reader. -->
		<span aria-hidden="true">{STATUS_TEXT.failed}</span>
	</Tooltip.Content>
</Tooltip>
