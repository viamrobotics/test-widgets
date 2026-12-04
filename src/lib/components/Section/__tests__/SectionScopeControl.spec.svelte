<script lang="ts">
	import type { SectionQuery } from '../use-section-errors.svelte'

	import { Section, useSectionErrors } from '..'
	import ControlSection from '../../ControlSection.svelte'

	interface Props {
		mutationError?: Error | null
		isHosted?: boolean
		showBody?: boolean
		queries?: SectionQuery[]
	}

	const { mutationError = null, isHosted = true, showBody = true, queries = [] }: Props = $props()

	const sectionErrors = useSectionErrors(() => ({ queries, mutations: [{ error: mutationError }] }))
</script>

{#snippet control()}
	<ControlSection
		title="Quick move"
		{sectionErrors}
	>
		<button type="button">Forward</button>
	</ControlSection>
{/snippet}

{#if isHosted}
	<Section.Scope>
		<div data-testid="pane-header">
			<h3><Section.Method /></h3>
			<Section.Docs />
			<Section.Errors />
		</div>
		<div data-testid="pane-body">
			{#if showBody}
				{@render control()}
			{/if}
		</div>
	</Section.Scope>
{:else}
	<div data-testid="pane-body">
		{@render control()}
	</div>
{/if}
