<script
	module
	lang="ts"
>
	const DEFAULT_SIGNALING_ADDRESS = 'https://app.viam.com:443'

	const FOUND_LABELS = {
		host: 'host',
		partId: 'part ID',
		apiKeyId: 'API key ID',
		apiKeyValue: 'API key',
	} as const
</script>

<script lang="ts">
	import { mdiCheck, mdiClose } from '@mdi/js'
	import { Checkbox } from '@viamrobotics/prime-controls'
	import {
		Collapsible,
		Dialog,
		Field,
		Hint,
		Icon,
		Input,
		Label,
		Textarea,
	} from '@viamrobotics/prime-ui'

	import type { MachineConfigs, NamedMachineConfig } from './machine-config'

	import {
		type ConnectionDetails,
		type PastedConnection,
		readPastedConnection,
	} from './read-pasted-connection'

	interface Props {
		/** Whether the dialog shows. Two-way bindable, so a trigger outside the dialog can open it. */
		open: boolean
		machines: MachineConfigs
		/** Called with the name of the machine to connect to once the machines are saved. */
		onadded: (name: string) => void
	}

	let { open = $bindable(), machines, onadded }: Props = $props()

	function emptyFields() {
		return {
			name: '',
			host: '',
			partId: '',
			apiKeyId: '',
			apiKeyValue: '',
			signalingAddress: DEFAULT_SIGNALING_ADDRESS,
			serviceHost: '',
			disableSessions: false,
		}
	}

	let fields = $state(emptyFields())
	let pastedText = $state('')
	let pasted = $state.raw<PastedConnection>()
	let isSubmitted = $state(false)

	const trimmed = $derived({
		name: fields.name.trim(),
		host: fields.host.trim(),
		partId: fields.partId.trim(),
		signalingAddress: fields.signalingAddress.trim(),
	})

	const isEnvName = $derived(machines.isEnvConfig(trimmed.name))
	const nameError = $derived.by(() => {
		if (trimmed.name === '') return 'Enter a name.'
		return isEnvName ? 'A machine from .env.local already has this name.' : undefined
	})

	const missing = $derived({
		host: trimmed.host === '',
		partId: trimmed.partId === '',
		signalingAddress: trimmed.signalingAddress === '',
	})

	const isValid = $derived(
		nameError === undefined && !missing.host && !missing.partId && !missing.signalingAddress
	)

	const pastedConfigs = $derived(pasted?.kind === 'configs' ? pasted.configs : undefined)

	const foundSummary = $derived.by(() => {
		if (pasted?.kind !== 'details') return undefined
		const { details } = pasted
		const found = Object.entries(FOUND_LABELS).flatMap(([field, label]) =>
			field in details ? [label] : []
		)

		return found.length > 0 ? `Found ${new Intl.ListFormat('en').format(found)}` : undefined
	})

	function reset() {
		fields = emptyFields()
		pastedText = ''
		pasted = undefined
		isSubmitted = false
	}

	function fill(details: ConnectionDetails) {
		fields = {
			name: details.name ?? fields.name,
			host: details.host ?? fields.host,
			partId: details.partId ?? fields.partId,
			apiKeyId: details.apiKeyId ?? fields.apiKeyId,
			apiKeyValue: details.apiKeyValue ?? fields.apiKeyValue,
			signalingAddress: details.signalingAddress ?? fields.signalingAddress,
			serviceHost: details.serviceHost ?? fields.serviceHost,
			disableSessions: details.disableSessions ?? fields.disableSessions,
		}
	}

	function readPaste() {
		pasted = readPastedConnection(pastedText)
		if (pasted?.kind === 'details') fill(pasted.details)
	}

	function optional(value: string) {
		return value.trim() === '' ? undefined : value.trim()
	}

	function formConfig(): NamedMachineConfig {
		return {
			...trimmed,
			apiKeyId: optional(fields.apiKeyId),
			apiKeyValue: optional(fields.apiKeyValue),
			serviceHost: optional(fields.serviceHost),
			disableSessions: fields.disableSessions || undefined,
		}
	}

	function add(configs: NamedMachineConfig[]) {
		const first = configs.find(({ name }) => !machines.isEnvConfig(name))
		machines.add(configs)
		open = false
		reset()
		if (first) onadded(first.name)
	}

	function submit(event: SubmitEvent) {
		event.preventDefault()
		if (pastedConfigs) {
			add(pastedConfigs)
			return
		}

		isSubmitted = true
		if (isValid) add([formConfig()])
	}

	function fieldState(hasError: boolean) {
		return isSubmitted && hasError ? 'error' : 'none'
	}
</script>

<Dialog bind:open>
	<Dialog.Content
		class="flex max-h-[calc(100vh-2rem)] w-[calc(100%-2rem)] max-w-3xl flex-col overflow-hidden p-0"
	>
		<form
			class="flex min-h-0 flex-col"
			novalidate
			onsubmit={submit}
		>
			<header class="border-light flex items-center gap-2 border-b px-4 py-3">
				<Dialog.Title class="text-heading text-base font-semibold">Add a machine</Dialog.Title>
				<Dialog.Close
					aria-label="Close"
					class="icon-button ml-auto"
				>
					<Icon
						icon={mdiClose}
						aria-hidden="true"
					/>
				</Dialog.Close>
			</header>

			<div class="flex min-h-0 flex-wrap gap-6 overflow-y-auto p-2">
				<section
					aria-labelledby="add-machine-paste"
					class="flex min-w-0 flex-[1_1_18rem] flex-col gap-3"
				>
					<h3
						id="add-machine-paste"
						class="text-xs"
					>
						<span class="font-semibold">Option A</span>
						<span class="text-subtle-2">Paste the connect code</span>
					</h3>
					<Field
						label="Code sample from the machine's CONNECT tab"
						class="flex flex-col gap-1"
					>
						<Label class="text-xs" />
						<Textarea
							bind:value={pastedText}
							class="font-roboto-mono text-xs"
							rows={9}
							spellcheck="false"
							oninput={readPaste}
						/>
						<Hint>
							Reads the host and API key from the TypeScript or Python sample, or a machine config
							as JSON, and fills the fields.
						</Hint>
					</Field>
					<div aria-live="polite">
						{#if pastedConfigs}
							<p
								class="bg-success-light text-success-dark flex items-center gap-1.5 px-3 py-2 text-xs"
							>
								<Icon
									icon={mdiCheck}
									size="sm"
									aria-hidden="true"
								/>
								Found {pastedConfigs.length} machines. Adding them skips the fields.
							</p>
						{:else if foundSummary}
							<p
								class="bg-success-light text-success-dark flex items-center gap-1.5 px-3 py-2 text-xs"
							>
								<Icon
									icon={mdiCheck}
									size="sm"
									aria-hidden="true"
								/>
								{foundSummary}
							</p>
						{:else if pastedText.trim() !== ''}
							<p class="bg-warning-light text-warning-dark px-3 py-2 text-xs">
								Found no connection details in that text.
							</p>
						{/if}
					</div>
				</section>

				<div
					class="bg-light hidden w-px self-stretch sm:block"
					aria-hidden="true"
				></div>

				<fieldset
					class="flex min-w-0 flex-[1_1_18rem] flex-col gap-3"
					disabled={pastedConfigs !== undefined}
				>
					<legend class="mb-3 text-xs">
						<span class="font-semibold">Option B</span>
						<span class="text-subtle-2">Fill in by hand</span>
					</legend>
					<Field
						label="Name"
						class="flex flex-col gap-1"
						required
						state={fieldState(nameError !== undefined)}
					>
						<Label class="text-xs" />
						<Input bind:value={fields.name} />
						{#if isSubmitted && nameError}
							<Hint>{nameError}</Hint>
						{:else}
							<Hint state="none">Shown in the machine picker.</Hint>
						{/if}
					</Field>
					<Field
						label="Host"
						class="flex flex-col gap-1"
						required
						state={fieldState(missing.host)}
					>
						<Label class="text-xs" />
						<Input
							bind:value={fields.host}
							class="font-roboto-mono text-xs"
						/>
						{#if isSubmitted && missing.host}<Hint>Enter the machine's host.</Hint>{/if}
					</Field>
					<Field
						label="Part ID"
						class="flex flex-col gap-1"
						required
						state={fieldState(missing.partId)}
					>
						<Label class="text-xs" />
						<Input
							bind:value={fields.partId}
							class="font-roboto-mono text-xs"
						/>
						{#if isSubmitted && missing.partId}
							<Hint>Enter the part ID from the machine's CONNECT tab.</Hint>
						{/if}
					</Field>
					<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
						<Field
							label="API key ID"
							class="flex flex-col gap-1"
						>
							<Label class="text-xs" />
							<Input
								bind:value={fields.apiKeyId}
								class="font-roboto-mono text-xs"
							/>
						</Field>
						<Field
							label="API key"
							class="flex flex-col gap-1"
						>
							<Label class="text-xs" />
							<Input
								bind:value={fields.apiKeyValue}
								class="font-roboto-mono text-xs"
								type="password"
								autocomplete="off"
							/>
						</Field>
					</div>
					<Collapsible>
						<Collapsible.Trigger class="text-subtle-1 py-1 text-xs font-semibold">
							Advanced
						</Collapsible.Trigger>
						<Collapsible.Content class="flex flex-col gap-3 pt-2">
							<Field
								label="Signaling address"
								class="flex flex-col gap-1"
								required
								state={fieldState(missing.signalingAddress)}
							>
								<Label class="text-xs" />
								<Input
									bind:value={fields.signalingAddress}
									class="font-roboto-mono text-xs"
								/>
								{#if isSubmitted && missing.signalingAddress}
									<Hint>Enter a signaling address.</Hint>
								{/if}
							</Field>
							<Field
								label="Service host"
								class="flex flex-col gap-1"
							>
								<Label class="text-xs" />
								<Input
									bind:value={fields.serviceHost}
									class="font-roboto-mono text-xs"
									placeholder="Same as the host"
								/>
							</Field>
							<Checkbox
								bind:checked={fields.disableSessions}
								label="Disable sessions"
							/>
						</Collapsible.Content>
					</Collapsible>
				</fieldset>
			</div>

			<footer class="border-light bg-light flex flex-wrap items-center gap-2 border-t px-4 py-3">
				<p class="text-subtle-2 text-xs">Saved in this browser only, never committed.</p>
				<Dialog.Close class="button ml-auto">Cancel</Dialog.Close>
				<button
					class="button button-dark"
					type="submit"
				>
					{pastedConfigs ? `Add ${pastedConfigs.length} machines` : 'Add and connect'}
				</button>
			</footer>
		</form>
	</Dialog.Content>
</Dialog>
