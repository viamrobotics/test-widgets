<script lang="ts">
	import type { ResourceTriplet } from '#lib/resource-triplet.js'
	import type { Snippet } from 'svelte'
	import type { HTMLAttributes } from 'svelte/elements'

	import { untrack } from 'svelte'

	import type { Sources } from './api-section.ts'

	import { Section } from './Section'
	import {
		claimSectionHostScope,
		createSectionScope,
		provideSectionScope,
		type SectionScopeSources,
	} from './Section/section-scope-context.svelte'

	type Props = HTMLAttributes<HTMLElement> &
		Sources & {
			/** RDK method name in PascalCase. */
			method: string
			api: ResourceTriplet
			/**
			 * @deprecated Exists only for the migration. Removed once every section passes it.
			 */
			skeleton?: boolean
			subheading?: Snippet
			/**
			 * Controls that act on the section's result, such as Copy JSON. They sit at the end of the
			 * heading row, or on a row of their own when a host's header draws the heading.
			 */
			actions?: Snippet
		}

	const {
		method,
		api,
		queries = [],
		mutations = [],
		subheading,
		actions,
		skeleton = false,
		children,
		...rest
	}: Props = $props()

	function buildSources(): SectionScopeSources {
		return {
			method,
			api,
			queries,
			mutations,
		}
	}

	// Inside a host's `Section.Scope`, the host's header draws the method, docs, and errors.
	const hostScope = claimSectionHostScope()
	const isUnderHostHeader = hostScope !== undefined
	const scope = hostScope ?? provideSectionScope(createSectionScope(buildSources))

	$effect(() => {
		// Registering writes the scope's contributors, so it must not subscribe this effect to them.
		return untrack(() => hostScope?.register(buildSources))
	})
</script>

<Section
	errorReporter={scope}
	{...rest}
>
	{#if !isUnderHostHeader}
		<div class="flex flex-col gap-0.5">
			<Section.Heading>
				<Section.Method
					{method}
					{api}
				/>
				{#snippet aside()}
					<Section.Errors />
					{#if actions}
						<div class="ml-auto flex items-center gap-1">
							{@render actions()}
						</div>
					{/if}
				{/snippet}
			</Section.Heading>
			{@render subheading?.()}
		</div>
	{/if}

	<!-- The host's `Section.Loading` is the bar under its header, so the controls stay drawn. -->
	<Section.Body
		isLoading={scope.isLoading}
		skeleton={skeleton || isUnderHostHeader}
	>
		{#if actions && isUnderHostHeader}
			<div class="flex justify-end gap-1">
				{@render actions()}
			</div>
		{/if}
		{@render children?.()}
	</Section.Body>
</Section>
