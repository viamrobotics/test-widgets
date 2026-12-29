<!--
@component
A resource's Stop button with the result of the last press at the left of its row. Presses can
overlap, so only the newest one writes the result.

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
		/**
		 * What a stop that succeeded reads, such as "Stopped".
		 * @default ''
		 */
		successText?: string
	}

	const { onstop, successText = '' }: Props = $props()

	let latestPress = 0
	let status = $state.raw({ text: '', isFailure: false })

	async function stop() {
		latestPress += 1
		const press = latestPress
		status = { text: '', isFailure: false }
		try {
			await onstop()
			if (press === latestPress) status = { text: successText, isFailure: false }
		} catch {
			if (press === latestPress) status = { text: 'Stop failed', isFailure: true }
		}
	}
</script>

<div class="flex items-center gap-2">
	<div class="min-w-0 flex-1">
		<StatusLine
			text={status.text}
			isFailure={status.isFailure}
		/>
	</div>
	<StopButton
		onstop={() => {
			void stop()
		}}
	/>
</div>
