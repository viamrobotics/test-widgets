<script
	lang="ts"
	module
>
	const BUSY_REASON = 'Wait for the command in flight to finish.'
</script>

<script lang="ts">
	import { CodeEditor } from '@viamrobotics/prime-editor'
	import { Banner, Progress } from '@viamrobotics/prime-ui'
	import { type ResourceName, Struct } from '@viamrobotics/sdk'
	import { createResourceMutation } from '@viamrobotics/svelte-sdk'
	import { supportsDoCommand } from '#lib/client-map.js'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import { Section } from '#lib/components/Section/index.js'
	import {
		claimSectionHostScope,
		createSectionScope,
		provideSectionScope,
	} from '#lib/components/Section/section-scope-context.svelte.js'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { createCommonMethodClient } from '#lib/create-common-method-client.svelte.js'
	import { formatResourceAPI } from '#lib/format-resource-api.js'
	import { formatResourceKey } from '#lib/format-resource-key.js'
	import { toError } from '#lib/to-error.js'
	import { PersistedState } from 'runed'
	import { untrack } from 'svelte'

	import type { DoCommandHeaderSnippet } from './do-command-header'

	interface Props {
		partID: string
		resource: ResourceName
		/**
		 * Optional bindable editor value. Use `bind:input` (including function
		 * bindings) to control it from a parent. When unbound, falls back to the
		 * widget's persisted local state — assignments still update locally so the
		 * editor cannot freeze.
		 */
		input?: string
		/** Rendered above the input/output editor row. */
		header?: DoCommandHeaderSnippet
	}

	let { partID, resource, header, input = $bindable() }: Props = $props()

	const client = createCommonMethodClient(
		() => resource,
		() => partID,
		() => resource.name
	)

	const doCommandMutation = createResourceMutation(client, 'doCommand')

	const uid = $props.id()

	// Inside a host's scope the host's header carries the indicator. Bare, the widget scopes itself.
	const hostScope = claimSectionHostScope()

	let commandError = $state<Error | null>(null)
	// The input text that Execute was pressed on while it did not parse.
	let pressedInvalidInput = $state<string>()
	let output = $state('')

	const isSupported = $derived(supportsDoCommand(resource))

	const persisted = $derived(new PersistedState(`${partID}/${formatResourceKey(resource)}`, '{\n}'))

	const displayInput = $derived(input ?? persisted.current ?? '{\n}')
	const inputError = $derived(findParseError(displayInput))

	// A press on bad input fails with the parse error, for as long as that text stays in the editor.
	const isInputRefused = $derived(pressedInvalidInput === displayInput)
	const lastError = $derived(isInputRefused ? inputError : commandError)
	const statusText = $derived(lastError ? 'Execute failed' : '')

	if (hostScope === undefined) provideSectionScope(createSectionScope(buildOwnSources))

	$effect(() => {
		// Registering writes the scope's contributors, so it must not subscribe this effect to them.
		return untrack(() => hostScope?.register(buildOwnSources))
	})

	function findParseError(text: string) {
		try {
			Struct.fromJsonString(text)
			return null
		} catch (error) {
			return toError(error)
		}
	}

	function updateInput(value: string) {
		input = value
		persisted.current = value
		// Fixing the input ends the failed press, so breaking it again waits for the next press.
		if (findParseError(value) === null) pressedInvalidInput = undefined
	}

	function buildOwnSources() {
		return { method: 'DoCommand' }
	}

	async function execute() {
		if (doCommandMutation.isPending) return
		commandError = null
		if (inputError) {
			pressedInvalidInput = displayInput
			return
		}

		pressedInvalidInput = undefined
		try {
			const parsedInput = Struct.fromJsonString(displayInput)
			const data = await doCommandMutation.mutateAsync([parsedInput])
			output = JSON.stringify(data, null, 2)
		} catch (error) {
			commandError = toError(error)
		}
	}
</script>

{#if isSupported}
	<Section.Error error={lastError} />
	{#if header}
		<div class="border-light border-b">
			{@render header({ input: displayInput, setInput: updateInput })}
		</div>
	{/if}
	<div class="@container">
		<div class="flex flex-col @2xl:flex-row">
			<div class="flex min-w-0 flex-col gap-2 py-2 @2xl:flex-1">
				<div class="flex flex-row items-center gap-1 px-4">
					<span
						id="{uid}-input"
						class="text-default text-sm font-medium"
					>
						Input
					</span>
				</div>
				<CodeEditor
					bind:value={() => displayInput, updateInput}
					aria-labelledby="{uid}-input"
					class="h-40 @2xl:h-56 [&_.cm-editor]:h-full"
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

			<div
				class="border-light flex shrink-0 flex-row-reverse items-center gap-2 border-y px-4 py-2 @2xl:min-w-30 @2xl:flex-col @2xl:justify-center @2xl:gap-1 @2xl:border-x @2xl:border-y-0 @2xl:py-0"
			>
				<HeldBack reason={doCommandMutation.isPending ? BUSY_REASON : undefined}>
					{#snippet children(heldBack)}
						<button
							class="button button-dark button-compact"
							type="button"
							{...heldBack}
							onclick={execute}
						>
							Execute
						</button>
					{/snippet}
				</HeldBack>
				<div class="min-w-0 flex-1 @2xl:flex-none">
					<StatusLine
						text={statusText}
						isFailure={!isInputRefused && commandError !== null}
					/>
				</div>
			</div>

			<div class="flex min-w-0 flex-col gap-2 py-2 @2xl:flex-1">
				<div class="flex flex-row items-center gap-2 pr-4">
					<span
						id="{uid}-output"
						class="text-default pl-4 text-sm font-medium"
					>
						Output
					</span>
					{#if doCommandMutation.isPending}
						<Progress
							label="Running command"
							class="w-24"
						/>
					{/if}
					{#if hostScope === undefined}
						<span class="ml-auto"><Section.Errors /></span>
					{/if}
				</div>
				<CodeEditor
					aria-labelledby="{uid}-output"
					class="h-40 @2xl:h-56 [&_.cm-editor]:h-full"
					language="json"
					value={output}
					readonly
				/>
			</div>
		</div>
	</div>
{:else}
	<div class="p-2">
		<Banner variant="info">
			<Banner.Description>
				DoCommand for {formatResourceAPI(resource)} is not supported in the UI. Consider using one of
				our SDKs.
			</Banner.Description>
		</Banner>
	</div>
{/if}
