<!--
@component
Runs the task once, using `run`, with the JSON input the reader types. It ignores a press while its own run is in flight, and the press is dropped, never queued. It joins no conflict group, so `Task.Stop` stays live while a run is in flight. A press on input that does not parse sends nothing and puts the parse error in the section's error indicator. The result's outcome and output JSON appear below the button, and the status line reports whether the run succeeded or failed. The input is kept per resource in local storage.
-->
<script
	module
	lang="ts"
>
	const BUSY_REASON = 'Wait for the run in flight to finish.'
	const DEFAULT_INPUT = '{\n}'
</script>

<script lang="ts">
	import { CodeEditor } from '@viamrobotics/prime-editor'
	import { CodeSnippet } from '@viamrobotics/prime-ui'
	import { Struct, TaskClient, type TaskResult } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import CopyButton from '#lib/components/CopyButton.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import { createInFlightGuard } from '#lib/components/in-flight-guard.svelte.js'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { toError } from '#lib/to-error.js'
	import { PersistedState } from 'runed'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const uid = $props.id()

	const client = createResourceClient(
		TaskClient,
		() => partID,
		() => resourceName
	)

	const runMutation = createResourceMutation(client, 'run')

	const guard = createInFlightGuard()

	const persisted = $derived(
		new PersistedState(`task-run-input/${partID}/${resourceName}`, DEFAULT_INPUT)
	)

	let status = $state({ text: '', isFailure: false })
	let result = $state<TaskResult>()
	// The input text that Run was pressed on while it did not parse.
	let pressedInvalidInput = $state<string>()

	const input = $derived(persisted.current)
	const inputError = $derived(findParseError(input))
	const busyReason = $derived(guard.isBusy ? BUSY_REASON : undefined)

	// A press on bad input fails with the parse error, for as long as that text stays in the editor.
	const isInputRefused = $derived(pressedInvalidInput === input)
	// A refused press is the last result, so its parse error takes the place of an older run's error.
	const lastAttempt = $derived(isInputRefused ? { error: inputError } : runMutation)

	const outputJson = $derived(
		result?.output === undefined
			? undefined
			: JSON.stringify(new Struct(result.output).toJson(), null, 2)
	)

	function findParseError(text: string) {
		try {
			Struct.fromJsonString(text)
			return null
		} catch (error) {
			return toError(error)
		}
	}

	function updateInput(value: string) {
		persisted.current = value
		// Fixing the input ends the failed press, so breaking it again waits for the next press.
		if (findParseError(value) === null) pressedInvalidInput = undefined
	}

	async function run() {
		if (guard.isBusy) return
		if (inputError) {
			pressedInvalidInput = input
			status = { text: '', isFailure: false }
			return
		}

		pressedInvalidInput = undefined
		const parsedInput = Struct.fromJsonString(input)
		const outcome = await guard.run(async () => {
			status = { text: 'Running', isFailure: false }
			result = undefined
			result = await runMutation.mutateAsync([parsedInput])
		})

		if (outcome === undefined) return
		status = {
			text: outcome === 'succeeded' ? 'Run finished' : 'Run failed',
			isFailure: outcome !== 'succeeded',
		}
	}
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="Run"
	api={ResourceTriplets.Task}
	mutations={[lastAttempt]}
>
	<div class="flex flex-col gap-1">
		<span
			id="{uid}-input"
			class="text-default text-xs font-medium"
		>
			Input
		</span>
		<CodeEditor
			bind:value={() => input, updateInput}
			aria-labelledby="{uid}-input"
			class="h-24 [&_.cm-editor]:h-full"
			language="json"
			aria-describedby={inputError ? `${uid}-input-error` : undefined}
			aria-invalid={inputError ? 'true' : undefined}
		/>
		{#if inputError}
			<span
				id="{uid}-input-error"
				class="sr-only"
			>
				Input is not valid JSON. {inputError.message}
			</span>
		{/if}
	</div>

	<div class="flex items-center gap-2">
		<div class="min-w-0 flex-1">
			<StatusLine
				text={isInputRefused ? 'Run failed' : status.text}
				isFailure={!isInputRefused && status.isFailure}
			/>
		</div>
		<HeldBack reason={busyReason}>
			{#snippet children(heldBack)}
				<button
					class="button button-dark button-compact"
					type="button"
					{...heldBack}
					onclick={run}
				>
					{#if guard.isBusy}
						<span
							class="progress-dots"
							aria-hidden="true"
						></span>
					{/if}
					Run
				</button>
			{/snippet}
		</HeldBack>
	</div>

	<ReadoutRow
		label="Outcome"
		value={result?.outcome}
	>
		{#if outputJson !== undefined}
			<CopyButton
				data={outputJson}
				ariaLabel="Copy output JSON"
			/>
		{/if}
	</ReadoutRow>
	{#if outputJson !== undefined}
		<CodeSnippet
			class="min-w-0"
			language="json"
			code={outputJson}
		/>
	{/if}
</ApiSection>
