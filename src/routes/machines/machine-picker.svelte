<script lang="ts">
	import { mdiCheck, mdiChevronDown, mdiPlus, mdiRobotOutline, mdiTrashCanOutline } from '@mdi/js'
	import { Icon, Popover } from '@viamrobotics/prime-ui'

	import type { MachineConfigs } from './machine-config'

	interface Props {
		machines: MachineConfigs
		selectedName: string | undefined
		/** The link that connects to a machine, keeping the rest of the page's state. */
		hrefFor: (name: string) => string
		onaddmachine: () => void
	}

	const { machines, selectedName, hrefFor, onaddmachine }: Props = $props()

	let open = $state(false)

	const addMachine = () => {
		open = false
		onaddmachine()
	}
</script>

<Popover bind:open>
	<Popover.Trigger
		class="button min-w-56 justify-between bg-white"
		aria-label="Machine: {selectedName ?? 'none'}"
	>
		<span class="flex min-w-0 items-center gap-1.5">
			<Icon
				icon={mdiRobotOutline}
				aria-hidden="true"
				class="text-gray-6"
			/>
			<span class={['truncate', !selectedName && 'text-subtle-2']}>
				{selectedName ?? 'No machine'}
			</span>
		</span>
		<Icon
			icon={mdiChevronDown}
			aria-hidden="true"
		/>
	</Popover.Trigger>
	<Popover.Content
		label="Machines"
		align="start"
		class="w-80 p-0"
	>
		{#if machines.current.length > 0}
			<ul class="py-1">
				{#each machines.current as { name, host } (name)}
					{@const isSelected = name === selectedName}
					<li class={['flex items-center pr-2', isSelected ? 'bg-medium' : 'hover:bg-ghost-light']}>
						<a
							href={hrefFor(name)}
							aria-current={isSelected ? 'page' : undefined}
							class="focus-ring flex min-w-0 grow items-center gap-2 px-3 py-2 text-sm"
							onclick={() => (open = false)}
						>
							<Icon
								icon={mdiCheck}
								aria-hidden="true"
								class={['shrink-0', !isSelected && 'invisible']}
							/>
							<span class="flex min-w-0 flex-col">
								<span class={['truncate', isSelected && 'font-semibold']}>{name}</span>
								<span class="text-subtle-2 font-roboto-mono truncate text-xs">{host}</span>
							</span>
						</a>
						{#if machines.isEnvConfig(name)}
							<span class="badge shrink-0">.env.local</span>
						{:else}
							<button
								type="button"
								class="icon-button shrink-0"
								aria-label="Remove {name}"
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
		{/if}
		<div class="border-light border-t py-1">
			<button
				type="button"
				class="text-link hover:bg-ghost-light focus-ring flex w-full items-center gap-2 px-3 py-2 text-sm font-medium"
				onclick={addMachine}
			>
				<Icon
					icon={mdiPlus}
					aria-hidden="true"
				/>
				Add machine…
			</button>
		</div>
		<p class="text-subtle-2 border-light border-t px-3 py-2 text-xs">
			Machines from <span class="font-roboto-mono">.env.local</span> cannot be removed here. Added machines
			live in this browser only.
		</p>
	</Popover.Content>
</Popover>
