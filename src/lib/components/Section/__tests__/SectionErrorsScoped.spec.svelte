<script lang="ts">
	import { createSectionScope, provideSectionScope } from '../section-scope-context.svelte'
	import SectionErrors from '../SectionErrors.svelte'

	interface Props {
		method?: string
		errors?: Error[]
		scopeErrors?: Error[]
	}

	const { method, errors, scopeErrors = [] }: Props = $props()

	provideSectionScope(
		createSectionScope(() => ({
			method,
			mutations: scopeErrors.map((error) => ({ error })),
		}))
	)
</script>

<SectionErrors {errors} />
