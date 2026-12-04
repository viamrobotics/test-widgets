<script lang="ts">
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import type { SectionQuery } from '../Section/use-section-errors.svelte'

	import ApiSection from '../ApiSection.svelte'

	interface Props {
		queries: SectionQuery[]
		lastError?: Error | null
		skeleton?: boolean
	}

	const { queries, lastError = null, skeleton = false }: Props = $props()
</script>

<ApiSection
	class="flex-col gap-2"
	method="GetPosition"
	api={ResourceTriplets.Servo}
	{queries}
	mutations={[{ error: lastError }]}
	{skeleton}
	data-testid="section"
>
	<p>content</p>
</ApiSection>
