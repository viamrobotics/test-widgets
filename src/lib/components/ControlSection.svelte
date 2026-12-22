<script lang="ts">
	import type { Snippet } from 'svelte'
	import type { ClassValue, HTMLAttributes } from 'svelte/elements'

	import { untrack } from 'svelte'

	import type { CollectedErrors } from './control-section.ts'

	import { Section } from './Section'
	import { claimSectionHostScope } from './Section/section-scope-context.svelte'
	import SectionHostLoading from './Section/SectionHostLoading.svelte'

	type Props = HTMLAttributes<HTMLElement> & {
		/** Names the control in its heading and in its error announcements, such as "Quick move". */
		title: string
		/** The control's `useSectionErrors` result. Leave it out for a control that reads nothing. */
		sectionErrors?: CollectedErrors
		headingClass?: ClassValue
		children: Snippet
		/** Replaces the title in the heading, such as links to the methods the control calls. */
		heading?: Snippet
	}

	const { title, sectionErrors, heading, headingClass, children, ...rest }: Props = $props()

	// Inside a host's `Section.Scope`, the host's header draws the title, the errors, and the loading bar.
	const hostScope = claimSectionHostScope()

	$effect(() => {
		// Registering writes the scope's contributors, so it must not subscribe this effect to them.
		return untrack(() =>
			hostScope?.register(() => ({ title, errors: sectionErrors?.errors ?? [] }))
		)
	})
</script>

<Section
	errorReporter={sectionErrors}
	{...rest}
>
	{#if hostScope}
		<SectionHostLoading {hostScope} />
	{:else}
		<Section.Heading class={headingClass}>
			{#if heading}
				{@render heading()}
			{:else}
				<span class="font-mono">{title}</span>
			{/if}
			{#snippet aside()}
				{#if sectionErrors}
					<Section.Errors
						label={title}
						errors={sectionErrors.errors}
					/>
				{/if}
			{/snippet}
		</Section.Heading>
	{/if}
	{@render children()}
</Section>
