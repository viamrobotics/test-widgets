<!--
@component
A resource's Stop button, with "Stop failed" at its right when the last press failed. The button
shows a press being sent and still takes another, since a stop always sends. Presses can overlap, so
only the newest one settles the row.

```svelte
<StopRow onstop={() => stopMutation.mutateAsync([])} />
```
-->
<script lang="ts">
	import StatusLine from './StatusLine.svelte'
	import StopButton from './StopButton.svelte'

	interface Props {
		/** Sends the stop. A rejection reads "Stop failed", and the section carries the error itself. */
		onstop: () => Promise<unknown>
	}

	const { onstop }: Props = $props()

	let latestPress = 0
	let phase = $state<'idle' | 'sending' | 'failed'>('idle')

	const isFailure = $derived(phase === 'failed')

	async function stop() {
		latestPress += 1
		const press = latestPress
		phase = 'sending'
		try {
			await onstop()
			if (press === latestPress) phase = 'idle'
		} catch {
			if (press === latestPress) phase = 'failed'
		}
	}
</script>

<div class="flex items-center gap-2">
	<StopButton
		isSending={phase === 'sending'}
		onstop={() => {
			void stop()
		}}
	/>
	<div class="min-w-0 flex-1">
		<StatusLine
			text={isFailure ? 'Stop failed' : ''}
			{isFailure}
		/>
	</div>
</div>
