<script lang="ts">
	import type { Snippet } from 'svelte'
	import type { HTMLAttributes } from 'svelte/elements'

	import { useSectionLoadingSlot } from './section-loading-slot.svelte'
	import SectionLoadingBar from './SectionLoadingBar.svelte'

	interface Props extends HTMLAttributes<HTMLDivElement> {
		children: Snippet
		aside?: Snippet
		/** A line under the title row. The section's loading bar sits below it. */
		subheading?: Snippet
	}

	const { children, aside, subheading, class: className, ...rest }: Props = $props()

	const loadingSlot = useSectionLoadingSlot()

	$effect(() => loadingSlot?.addHeading())
</script>

<div class="relative flex flex-col gap-0.5">
	<div
		class={['flex flex-row items-center gap-1', className]}
		{...rest}
	>
		<h3 class="flex flex-row items-center gap-1 text-sm font-semibold">
			{@render children()}
		</h3>
		{@render aside?.()}
	</div>
	{@render subheading?.()}
	<!-- In the gap between the heading and the body, out of flow, so the body never moves when the bar comes or goes. -->
	{#if loadingSlot?.isLoading}
		<div class="absolute inset-x-0 top-full">
			<SectionLoadingBar isLoading />
		</div>
	{/if}
</div>
