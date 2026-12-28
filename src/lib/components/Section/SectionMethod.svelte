<script lang="ts">
	import { useSectionScope } from './section-scope-context.svelte'

	interface Props {
		/**
		 * RDK method name in PascalCase. Leave it out to read the enclosing `Section.Scope`'s method,
		 * or its title when it hosts a control that calls no single method.
		 */
		method?: string
	}

	const { method }: Props = $props()

	const scope = useSectionScope()

	const name = $derived(method ?? scope?.method ?? scope?.title)
</script>

{#if name}
	<span class="font-mono">{name}</span>
{/if}
