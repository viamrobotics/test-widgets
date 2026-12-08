<script lang="ts">
	import type { ResourceName } from '@viamrobotics/sdk'

	import { CodeEditor } from '@viamrobotics/prime-editor'
	import { Banner } from '@viamrobotics/prime-ui'
	import { createResourceQuery } from '@viamrobotics/svelte-sdk'
	import { supportsGetStatus } from '#lib/client-map.js'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { createRefetchIntervalStore } from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { createCommonMethodClient } from '#lib/create-common-method-client.svelte.js'
	import { formatResourceAPI } from '#lib/format-resource-api.js'
	import { type ResourceTriplet, ResourceTriplets } from '#lib/resource-triplet.js'

	interface Props {
		partID: string
		resource: ResourceName
	}

	const { partID, resource }: Props = $props()

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resource.name,
		'getStatus'
	)

	const client = createCommonMethodClient(
		() => resource,
		() => partID,
		() => resource.name
	)

	const statusQuery = createResourceQuery(client, 'getStatus', () => ({
		refetchInterval: refetchInterval.current,
	}))

	const uid = $props.id()

	const api = $derived(formatResourceAPI(resource))
	const triplet = $derived<ResourceTriplet | undefined>(
		Object.values(ResourceTriplets).find((known) => known === api)
	)

	const output = $derived(
		statusQuery.data === undefined ? '' : JSON.stringify(statusQuery.data, null, 2)
	)
</script>

{#if triplet && supportsGetStatus(resource)}
	<ApiSection
		class="grow flex-col gap-2"
		method="GetStatus"
		api={triplet}
		queries={[statusQuery]}
	>
		<span
			id="{uid}-output"
			class="text-default text-sm font-medium"
		>
			Output
		</span>
		<CodeEditor
			aria-labelledby="{uid}-output"
			class="h-40 [&_.cm-editor]:h-full"
			language="json"
			value={output}
			readonly
		/>
		<RefetchController
			{refetchInterval}
			queries={[statusQuery]}
		/>
	</ApiSection>
{:else}
	<Banner variant="info">
		<Banner.Description>
			GetStatus for {api} is not supported in the UI. Consider using one of our SDKs.
		</Banner.Description>
	</Banner>
{/if}
