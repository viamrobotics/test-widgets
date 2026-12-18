<!--
@component
Shows the machine's definition as JSON, using `getDefinition`: the initial state, the events, and each state with its transitions, task, and timeout. It is read once, since the definition is fixed for the life of the service, and Refresh reads it again. It is a read, so it joins no conflict group. It takes no config props.
-->
<script lang="ts">
	import { CodeSnippet } from '@viamrobotics/prime-ui'
	import { stateMachineApi, StateMachineClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import CopyButton from '#lib/components/CopyButton.svelte'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		StateMachineClient,
		() => partID,
		() => resourceName
	)

	const definitionQuery = createResourceQuery(client, 'getDefinition', () => ({
		refetchInterval: false,
	}))

	const definition = $derived(definitionQuery.data)

	const definitionJson = $derived(
		definition === undefined
			? undefined
			: JSON.stringify(new stateMachineApi.GetDefinitionResponse(definition).toJson(), null, 2)
	)

	const initialText = $derived(definition?.initial === '' ? undefined : definition?.initial)
	const stateCountText = $derived(
		definition === undefined ? undefined : String(definition.states.length)
	)
	const eventsText = $derived(definition?.events.join(', '))

	function refresh() {
		void definitionQuery.refetch()
	}
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="GetDefinition"
	api={ResourceTriplets.StateMachine}
	queries={[definitionQuery]}
>
	<div class="field-grid gap-y-1">
		<ReadoutRow
			label="Initial"
			value={initialText}
		/>
		<ReadoutRow
			label="States"
			value={stateCountText}
		/>
		<ReadoutRow
			label="Events"
			value={eventsText === '' ? undefined : eventsText}
		/>
	</div>
	{#if definitionJson !== undefined}
		<div class="flex min-w-0 flex-col gap-1">
			<div class="flex items-center justify-between gap-2">
				<button
					class="button button-compact"
					type="button"
					onclick={refresh}
				>
					Refresh
				</button>
				<CopyButton
					data={definitionJson}
					ariaLabel="Copy definition JSON"
				/>
			</div>
			<CodeSnippet
				class="min-w-0"
				language="json"
				code={definitionJson}
			/>
		</div>
	{/if}
</ApiSection>
