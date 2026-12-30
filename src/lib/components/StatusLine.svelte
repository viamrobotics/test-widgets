<!--
@component
The line beside a widget's button that says how its last action went. It always holds its height, so text
arriving or clearing moves nothing.

```svelte
<StatusLine text={statusText} isFailure={outcome === 'failed'} />
<StatusLine text={statusText} isFailure={isFailure} isSpokenOnly={!isFailure} />
```
-->
<script lang="ts">
	interface Props {
		/** The step in flight, or how it ended. An empty string is the empty state. */
		text: string
		/** Draws the text in red. Take it from the state that chose the text, never from its words. */
		isFailure?: boolean
		/**
		 * Keeps the text for a screen reader, where the button already shows the step on screen.
		 * @default false
		 */
		isSpokenOnly?: boolean
		/** Names what the line is about to a screen reader, where a list draws one line per row. */
		subject?: string
	}

	const { text, isFailure = false, isSpokenOnly = false, subject }: Props = $props()
</script>

<!-- No role: many widget specs query getByRole('status'), and a second status role would break them. -->
<p
	class={['h-4 truncate text-xs leading-4', isFailure ? 'text-danger-dark' : 'text-subtle-2']}
	aria-live="polite"
	data-testid="status-line"
>
	{#if subject !== undefined && text !== ''}<span class="sr-only">
			{`${subject}: `}
		</span>{/if}{#if isSpokenOnly}<span class="sr-only">{text}</span>{:else}{text}{/if}
</p>
