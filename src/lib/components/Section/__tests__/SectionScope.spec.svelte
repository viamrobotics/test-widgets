<script lang="ts">
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import type { SectionQuery } from '../useSectionErrors.svelte'

	import { Section } from '..'
	import ApiSection from '../../ApiSection.svelte'

	interface Props {
		queries?: SectionQuery[]
		mutationError?: Error | null
		showBody?: boolean
		scopeMethod?: string
		scopeDocsHref?: string
	}

	const {
		queries = [],
		mutationError = null,
		showBody = true,
		scopeMethod,
		scopeDocsHref,
	}: Props = $props()
</script>

<Section.Scope
	method={scopeMethod}
	docsHref={scopeDocsHref}
>
	<div data-testid="pane-header">
		<h3><Section.Method /></h3>
		<Section.Docs />
		<Section.Errors />
	</div>
	<div data-testid="pane-body">
		<Section.Loading />
		{#if showBody}
			<ApiSection
				method="SetPower"
				api={ResourceTriplets.Motor}
				{queries}
				mutations={[{ error: mutationError }]}
			>
				{#snippet subheading()}<Section.Text>Move continuously</Section.Text>{/snippet}
				{#snippet actions()}<button type="button">Copy result</button>{/snippet}
				<button type="button">Execute</button>
			</ApiSection>
		{/if}
	</div>
</Section.Scope>
