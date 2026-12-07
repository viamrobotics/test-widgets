<script lang="ts">
	import { mdiPlus, mdiRobotOutline } from '@mdi/js'
	import { SvelteQueryDevtools } from '@tanstack/svelte-query-devtools'
	import { Icon } from '@viamrobotics/prime-ui'
	import { ViamProvider } from '@viamrobotics/svelte-sdk'

	import { goto } from '$app/navigation'
	import { resolve } from '$app/paths'
	import { page } from '$app/state'

	import CardView from './cards/card-view.svelte'
	import AddMachineDialog from './machines/add-machine-dialog.svelte'
	import { createMachineConfigs } from './machines/machine-configs.svelte'
	import PanePlayground from './panes/pane-playground.svelte'
	import { type PlaygroundView, readPlaygroundView } from './playground-view'
	import { buildDialConf, loadRobots } from './robots'
	import TopBar from './top-bar.svelte'

	const machines = createMachineConfigs(loadRobots())

	let isAddMachineOpen = $state(false)

	const params = $derived(page.url.searchParams)
	const requestedName = $derived(params.get('machine'))
	const selectedMachine = $derived(
		machines.current.find(({ name }) => name === requestedName) ?? machines.current.at(0)
	)

	const partID = $derived(selectedMachine?.partId)
	const dialConfigs = $derived(
		selectedMachine ? { [selectedMachine.partId]: buildDialConf(selectedMachine) } : {}
	)

	const view = $derived(readPlaygroundView(params.get('view')))
	const resourceKey = $derived(params.get('resource') ?? undefined)

	// The page's URL with these search params set, or deleted where the value is undefined.
	function hrefWith(changes: Record<string, string | undefined>) {
		const next = new URLSearchParams(params.toString())
		for (const [key, value] of Object.entries(changes)) {
			if (value === undefined) next.delete(key)
			else next.set(key, value)
		}

		const query = next.toString()
		return resolve(query === '' ? '/' : `/?${query}`)
	}

	function navigate(changes: Record<string, string | undefined>) {
		return goto(hrefWith(changes), { reset: false })
	}

	function hrefForMachine(name: string) {
		return hrefWith({ machine: name, resource: undefined })
	}

	function changeView(next: PlaygroundView) {
		return navigate({ view: next === 'panes' ? 'panes' : undefined })
	}

	function selectResource(key: string | undefined) {
		return navigate({ resource: key })
	}
</script>

<ViamProvider {dialConfigs}>
	<div class="bg-extralight flex h-dvh w-full flex-col">
		<TopBar
			{machines}
			selectedName={selectedMachine?.name}
			{partID}
			{view}
			hrefFor={hrefForMachine}
			onviewchange={changeView}
			onaddmachine={() => (isAddMachineOpen = true)}
		/>

		{#if partID === undefined}
			<main class="flex flex-1 items-center justify-center p-6">
				<div class="flex max-w-md flex-col items-center gap-3 text-center">
					<Icon
						class="text-gray-6"
						icon={mdiRobotOutline}
						size="xl"
						aria-hidden="true"
					/>
					<h1 class="font-space-grotesk text-heading text-lg font-semibold">
						Add a machine to start
					</h1>
					<p class="text-subtle-1 text-sm">
						Paste the code sample from a machine's <span class="font-roboto-mono">CONNECT</span>
						tab, or set
						<span class="font-roboto-mono">VITE_PLAYGROUND_ROBOTS</span>
						in
						<span class="font-roboto-mono">.env.local</span>
					</p>
					<button
						class="button button-dark"
						type="button"
						onclick={() => (isAddMachineOpen = true)}
					>
						<Icon
							icon={mdiPlus}
							aria-hidden="true"
						/>
						Add machine
					</button>
				</div>
			</main>
		{:else}
			{#key partID}
				{#if view === 'panes'}
					<PanePlayground
						bind:selectedKey={() => resourceKey, selectResource}
						{partID}
					/>
				{:else}
					<CardView
						bind:selectedKey={() => resourceKey, selectResource}
						{partID}
					/>
				{/if}
			{/key}
		{/if}
	</div>

	<AddMachineDialog
		bind:open={isAddMachineOpen}
		{machines}
		onadded={(name) => goto(hrefForMachine(name))}
	/>

	<SvelteQueryDevtools buttonPosition="bottom-left" />
</ViamProvider>
