<script lang="ts">
	import { mdiCheck, mdiRobotOutline, mdiTrashCanOutline } from '@mdi/js'
	import { Field, Hint, Icon, Label, Textarea } from '@viamrobotics/prime-ui'

	import { resolve } from '$app/paths'

	import type { MachineConfigs } from './machine-config'

	import { parseMachineConfigs } from './parse-machine-configs'

	interface Props {
		machines: MachineConfigs
		selectedName: string | undefined
	}

	const { machines, selectedName }: Props = $props()
	let pastedText = $state('')
	let hasError = $state(false)
	const machineQuery = (name: string) => new URLSearchParams({ machine: name }).toString()

	const handleSubmit = (event: SubmitEvent) => {
		event.preventDefault()

		const configs = parseMachineConfigs(pastedText)

		if (!configs) {
			hasError = true
			return
		}
		hasError = false
		machines.add(configs)
		pastedText = ''
	}
</script>

<ul
	aria-label="Machines"
	class="py-3"
>
	{#each machines.current as { name } (name)}
		<li class="hover:bg-ghost-light flex items-center pr-3 sm:pr-5">
			<a
				href={resolve(`?${machineQuery(name)}`)}
				aria-current={name === selectedName ? 'page' : undefined}
				class="focus:bg-ghost-light active:bg-ghost-medium flex min-w-0 grow items-center gap-1.5 px-3 py-1 text-sm sm:px-5"
			>
				<Icon
					icon={mdiCheck}
					aria-hidden="true"
					class={['text-gray-6', name !== selectedName && 'opacity-0']}
				/>
				<Icon
					icon={mdiRobotOutline}
					aria-hidden="true"
					class="text-gray-6"
				/>
				<span class="truncate overflow-auto">
					{name}
				</span>
			</a>
			{#if !machines.isEnvConfig(name)}
				<button
					type="button"
					class="icon-button"
					aria-label={`Remove ${name}`}
					onclick={() => machines.remove(name)}
				>
					<Icon
						icon={mdiTrashCanOutline}
						aria-hidden="true"
					/>
				</button>
			{/if}
		</li>
	{/each}
</ul>

<details
	open={machines.current.length === 0}
	class="px-3 pb-3 sm:px-5"
>
	<summary class="cursor-pointer py-1 text-sm">Add a machine</summary>
	<form
		class="flex flex-col gap-2 pt-2"
		onsubmit={handleSubmit}
	>
		<Field
			label="Machine config JSON"
			state={hasError ? 'error' : 'none'}
			class="flex flex-col gap-1"
		>
			<Label class="text-xs" />
			<Textarea
				bind:value={pastedText}
				rows={6}
				spellcheck="false"
				class="font-roboto-mono text-xs"
			/>
			<Hint state="none"
				>Paste one machine config with a name, or a whole VITE_PLAYGROUND_ROBOTS value.</Hint
			>
			{#if hasError}
				<Hint role="alert">That text is not a valid machine config.</Hint>
			{/if}
		</Field>
		<button
			type="submit"
			class="button"
		>
			Add machine
		</button>
	</form>
</details>
