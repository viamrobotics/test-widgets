<!--
@component
The line under a widget that says how its last action went. It always holds its height, so text
arriving or clearing moves nothing.

```svelte
<StatusLine text={statusText} isFailure={outcome === 'failed'} />
```
-->
<script lang="ts">
	interface Props {
		/** The step in flight, or how it ended. An empty string is the empty state. */
		text: string
		/** Draws the text in red. Take it from the state that chose the text, never from its words. */
		isFailure?: boolean
	}

	const { text, isFailure = false }: Props = $props()
</script>

<!-- No role: many widget specs query getByRole('status'), and a second status role would break them. -->
<p
	class={['h-4 truncate text-xs leading-4', isFailure ? 'text-danger-dark' : 'text-subtle-2']}
	aria-live="polite"
	data-testid="status-line"
>
	{text}
</p>
