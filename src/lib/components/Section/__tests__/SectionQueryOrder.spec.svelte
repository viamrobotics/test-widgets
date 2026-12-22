<script lang="ts">
	import { createQuery, type QueryClient } from '@tanstack/svelte-query'

	import { Section, useSectionErrors } from '..'

	interface Props {
		queryClient: QueryClient
		readFirst: () => Promise<string>
		readSecond: () => Promise<string>
	}

	const { queryClient, readFirst, readSecond }: Props = $props()

	const first = createQuery(
		() => ({ queryKey: ['first'], queryFn: () => readFirst(), retry: false }),
		() => queryClient
	)
	const second = createQuery(
		() => ({ queryKey: ['second'], queryFn: () => readSecond(), retry: false }),
		() => queryClient
	)

	const sectionErrors = useSectionErrors(() => ({ queries: [first, second] }))

	function refetchBoth() {
		void first.refetch()
		void second.refetch()
	}
</script>

<Section class="flex-col">
	<Section.Body isLoading={sectionErrors.isLoading}>
		<ul>
			{#each sectionErrors.errors as error (error.message)}
				<li>{error.message}</li>
			{/each}
		</ul>
		<button
			type="button"
			onclick={refetchBoth}
		>
			Refetch
		</button>
	</Section.Body>
</Section>
