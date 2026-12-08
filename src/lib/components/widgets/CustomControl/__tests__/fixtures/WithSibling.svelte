<script lang="ts">
	import type { ComponentProps } from 'svelte'

	import { Section } from '#lib/components/Section/index.js'

	import Subject from '../../CustomControl.svelte'

	interface Props extends ComponentProps<typeof Subject> {
		/** Draws the control inside a host's section scope, with the host's own error indicator. */
		inHostScope?: boolean
	}

	const { inHostScope = false, ...props }: Props = $props()
</script>

<p data-testid="sibling">Beside the control</p>
{#if inHostScope}
	<Section.Scope>
		<Section.Errors />
		<Subject {...props} />
	</Section.Scope>
{:else}
	<Subject {...props} />
{/if}
