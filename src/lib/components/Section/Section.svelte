<script lang="ts">
	import type { Snippet } from 'svelte'
	import type { HTMLAttributes } from 'svelte/elements'

	import { provideSectionErrorReporter, type SectionErrorReporter } from './section-error-reporter'
	import { provideSectionLoadingSlot } from './section-loading-slot.svelte'

	interface Props extends HTMLAttributes<HTMLElement> {
		/** Collects errors that `Section.Error` parts inside the section report, e.g. `useSectionErrors`' result. */
		errorReporter?: SectionErrorReporter
		children: Snippet
	}

	const { children, errorReporter, class: className, ...rest }: Props = $props()

	provideSectionErrorReporter(() => errorReporter)
	provideSectionLoadingSlot()
</script>

<!--
	A widget draws flush to its box. An `sr-only` span is a 1 px box with a -1 px margin, so at the end
	edge it pokes 1 px past the box and the host scrolls. Pinned to the left, it stays inside.
-->
<section
	class={['relative flex [&_.sr-only]:left-0', className]}
	{...rest}
>
	{@render children()}
</section>
