<script lang="ts">
	import type { Snippet } from 'svelte'

	import { providePip } from './pip/context.svelte.ts'
	import { provideWidgetState } from './resource-widget-state.ts'

	interface Props {
		children: Snippet
	}

	const { children }: Props = $props()

	provideWidgetState()
	providePip()
</script>

{@render children()}
