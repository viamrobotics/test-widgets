<script lang="ts">
	import type { Snippet } from 'svelte'
	import type { ClassValue, HTMLAttributes } from 'svelte/elements'

	import { untrack } from 'svelte'

	import type { SectionErrorReporter } from './Section/section-error-reporter'

	import { Section } from './Section'
	import { claimSectionHostScope } from './Section/section-scope-context.svelte'

	interface CollectedErrors extends SectionErrorReporter {
		readonly errors: Error[]
	}

	type Props = HTMLAttributes<HTMLElement> & {
		/** Names the control in its heading and in its error announcements, such as "Quick move". */
		title: string
		/** The control's `useSectionErrors` result. Leave it out for a control that reads nothing. */
		sectionErrors?: CollectedErrors
		/** Replaces the title in the heading, such as links to the methods the control calls. */
		heading?: Snippet
		headingClass?: ClassValue
		children: Snippet
	}

	const { title, sectionErrors, heading, headingClass, children, ...rest }: Props = $props()

	// Inside a host's `Section.Scope`, the host's header draws the title and the errors.
	const hostScope = claimSectionHostScope()
	const isUnderHostHeader = hostScope !== undefined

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
	{#if !isUnderHostHeader}
		<Section.Heading class={headingClass}>
			{#if heading}
				{@render heading()}
			{:else}
				<span class="font-mono">{title}</span>
			{/if}
			{#snippet aside()}
				{#if sectionErrors}
					<Section.Errors
						errors={sectionErrors.errors}
						label={title}
					/>
				{/if}
			{/snippet}
		</Section.Heading>
	{/if}
	{@render children()}
</Section>
