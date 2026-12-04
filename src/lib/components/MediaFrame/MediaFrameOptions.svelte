<script lang="ts">
	import type { Snippet } from 'svelte'

	import { useMediaFrame } from './media-frame-context.svelte'

	interface Props {
		/** `MediaFrame.StartAutomatically`, `MediaFrame.CursorPosition`, and the host's own checkboxes. */
		children: Snippet
	}

	const { children }: Props = $props()

	useMediaFrame('Options')
</script>

<div class="flex flex-wrap items-center gap-x-6 gap-y-2">
	{@render children()}
</div>
