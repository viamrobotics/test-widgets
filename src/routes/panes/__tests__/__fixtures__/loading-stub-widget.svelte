<script lang="ts">
	import type { ResourceWidgetProps } from '#lib/resource-widget-types.js'

	import ApiSection from '#lib/components/ApiSection.svelte'
	import {
		loadingQuery,
		successQuery,
	} from '#lib/components/Section/__tests__/__fixtures__/section-errors.js'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import { stubLoad } from './stub-load.svelte'

	const { resourceName }: ResourceWidgetProps = $props()

	const query = $derived(stubLoad.isLoading ? loadingQuery() : successQuery())
</script>

<ApiSection
	class="flex-col"
	method="SetPower"
	api={ResourceTriplets.Motor}
	queries={[query]}
>
	<p>{resourceName} widget</p>
</ApiSection>
