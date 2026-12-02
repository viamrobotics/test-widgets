<script lang="ts">
	import type { Snippet } from 'svelte'

	import { CodeEditor } from '@viamrobotics/prime-editor'
	import { Banner, Hint, Progress } from '@viamrobotics/prime-ui'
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
	import { getResourceAPI } from '#lib/get-resource-api.js'
	import { getResourceKey } from '#lib/get-resource-key.js'
	import { toError } from '#lib/to-error.js'
	import { PersistedState } from 'runed'
	import { untrack } from 'svelte'

	interface Props {
		partID: string
		resource: ResourceName
		/** Rendered above the input/output editor row. */
		header?: Snippet<[{ input: string; setInput: (value: string) => void }]>
		/**
		 * Optional bindable editor value. Use `bind:input` (including function
		 * bindings) to control it from a parent. When unbound, falls back to the
		 * widget's persisted local state — assignments still update locally so the
		 * editor cannot freeze.
		 */
		input?: string
		/** Called with the input text on every edit. */
		onInputChange?: (input: string) => void
	}

	let { partID, resource, header, input = $bindable(), onInputChange }: Props = $props()

	const client = createCommonMethodClient(
		() => resource,
		() => partID,
		() => resource.name
	)

	const doCommandMutation = createResourceMutation(client, 'doCommand')

	const isSupported = $derived(supportsDoCommand(resource))

	let commandError = $state<Error | null>(null)
	// The input text that Execute was pressed on while it did not parse.
	let pressedInvalidInput = $state<string>()

	const BUSY_REASON = 'Wait for the command in flight to finish.'

	const persisted = $derived(new PersistedState(`${partID}/${getResourceKey(resource)}`, '{\n}'))

	const displayInput = $derived(input ?? persisted.current ?? '{\n}')

	const uid = $props.id()

	let output = $state('')

	const getParseError = (text: string) => {
		try {
			Struct.fromJsonString(text)
			return null
		} catch (error) {
			return toError(error)
		}
	}

	const updateInput = (value: string) => {
		input = value
		persisted.current = value
		onInputChange?.(value)
		// Fixing the input ends the failed press, so breaking it again waits for the next press.
		if (getParseError(value) === null) pressedInvalidInput = undefined
	}

	const inputError = $derived(getParseError(displayInput))

	// A press on bad input fails with the parse error, for as long as that text stays in the editor.
	const lastError = $derived(pressedInvalidInput === displayInput ? inputError : commandError)
	const statusText = $derived(lastError ? 'Execute failed' : '')

	// Inside a host's scope the host's header carries the indicator. Bare, the widget scopes itself.
	const hostScope = claimSectionHostScope()
	const getOwnSources = () => ({ method: 'DoCommand' })
	if (hostScope === undefined) provideSectionScope(createSectionScope(getOwnSources))

	$effect(() => {
		// Registering writes the scope's contributors, so it must not subscribe this effect to them.
		return untrack(() => hostScope?.register(getOwnSources))
	})

	const execute = async () => {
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
						class="text-default text-sm font-medium">Input</span
					>
				</div>
				<CodeEditor
					aria-labelledby="{uid}-input"
					aria-describedby={inputError ? `${uid}-input-error` : undefined}
					aria-invalid={inputError ? 'true' : undefined}
					language="json"
					bind:value={() => displayInput, updateInput}
					class="h-40 @2xl:h-56 [&_.cm-editor]:h-full"
				/>
				{#if inputError}
					<Hint
						id="{uid}-input-error"
						state="error"
						class="px-4 wrap-break-word"
					>
						Input is not valid JSON. {inputError.message}
					</Hint>
				{/if}
			</div>

			<div
				class="border-light flex shrink-0 flex-col items-center justify-center gap-1 border-y px-4 py-2 @2xl:border-x @2xl:border-y-0 @2xl:py-0"
			>
				<HeldBack reason={doCommandMutation.isPending ? BUSY_REASON : undefined}>
					{#snippet children(heldBack)}
						<button
							type="button"
							class="button button-dark button-compact"
							{...heldBack}
							onclick={execute}
						>
							Execute
						</button>
					{/snippet}
				</HeldBack>
				<StatusLine text={statusText} />
			</div>

			<div class="flex min-w-0 flex-col gap-2 py-2 @2xl:flex-1">
				<div class="flex flex-row items-center gap-2 pr-4">
					<span
						id="{uid}-output"
						class="text-default pl-4 text-sm font-medium">Output</span
					>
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
					language="json"
					value={output}
					readonly
					class="h-40 @2xl:h-56 [&_.cm-editor]:h-full"
				/>
			</div>
		</div>
	</div>
{:else}
	<div class="p-2">
		<Banner variant="info">
			<Banner.Description>
				DoCommand for {getResourceAPI(resource)} is not supported in the UI. Consider using one of our
				SDKs.
			</Banner.Description>
		</Banner>
	</div>
{/if}
