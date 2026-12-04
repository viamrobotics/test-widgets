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
	import { getResourceAPI } from '#lib/get-resource-api.js'
	import { type ResourceTriplet, ResourceTriplets } from '#lib/resource-triplet.js'

	interface Props {
		partID: string
		resource: ResourceName
	}

	const { partID, resource }: Props = $props()

	const api = $derived(getResourceAPI(resource))
	const triplet = $derived<ResourceTriplet | undefined>(
		Object.values(ResourceTriplets).find((known) => known === api)
	)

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

	const output = $derived(
		statusQuery.data === undefined ? '' : JSON.stringify(statusQuery.data, null, 2)
	)

	const uid = $props.id()
</script>

{#if triplet && supportsGetStatus(resource)}
	<ApiSection
		method="GetStatus"
		api={triplet}
		queries={[statusQuery]}
		class="grow flex-col gap-2"
	>
		<span
			id="{uid}-output"
			class="text-default text-sm font-medium">Output</span
		>
		<CodeEditor
			aria-labelledby="{uid}-output"
			language="json"
			value={output}
			readonly
			class="h-40 [&_.cm-editor]:h-full"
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
