<script lang="ts">
	interface Props {
		/** The step in flight. An empty string is the empty state. */
		text: string
	}

	const { text }: Props = $props()
</script>

<!-- No role: many widget specs query getByRole('status'), and a second status role would break them. -->
<p
	class="text-subtle-2 h-4 truncate text-xs leading-4"
	aria-live="polite"
	data-testid="status-line"
>
	{text}
</p>
