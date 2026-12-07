<script lang="ts">
	import { Field, Hint, Label, Textarea } from '@viamrobotics/prime-ui'
	import { ViamProvider } from '@viamrobotics/svelte-sdk'
	import CustomControl from '#lib/components/widgets/CustomControl/CustomControl.svelte'

	import { page } from '$app/state'

	import { createMachineConfigs } from '../machines/machine-configs.svelte'
	import { buildDialConf, loadRobots } from '../robots'
	import { createDefaultArtifact } from './default-artifact'

	const machines = createMachineConfigs(loadRobots())

	let draftOverride = $state.raw<{ for: typeof draftKey; html: string }>()
	let applied = $state<string>()

	const partID = $derived(
		page.url.searchParams.get('partID') ?? machines.current.at(0)?.partId ?? ''
	)

	const resourceName = $derived(page.url.searchParams.get('resourceName') ?? '')
	const machine = $derived(machines.current.find(({ partId }) => partId === partID))
	const dialConfigs = $derived(machine ? { [partID]: buildDialConf(machine) } : {})

	// The textarea edit holds until resourceName changes.
	const draftKey = $derived({ resourceName })
	const draft = $derived(
		draftOverride?.for === draftKey ? draftOverride.html : createDefaultArtifact(resourceName)
	)
	const html = $derived(applied ?? createDefaultArtifact(resourceName))
</script>

<!-- The root layout brings no ViamProvider, so the page brings its own. -->
<main class="bg-extralight min-h-dvh p-6">
	<div class="mx-auto flex max-w-3xl flex-col gap-2">
		<h1 class="text-heading text-lg">Custom control</h1>

		<dl class="text-subtle-1 grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
			<dt>Part ID</dt>
			<dd class="font-roboto-mono">{partID || 'not set'}</dd>
			<dt>Resource name</dt>
			<dd class="font-roboto-mono">{resourceName || 'not set'}</dd>
		</dl>

		<div class="flex flex-col gap-2">
			<Field
				label="Control HTML"
				class="flex flex-col gap-1"
			>
				<Label />
				<Textarea
					bind:value={
						() => draft,
						(next) => {
							draftOverride = { for: draftKey, html: next }
						}
					}
					class="font-roboto-mono h-48 w-full text-xs"
					spellcheck="false"
				/>
				<Hint>Apply loads this HTML into the sandboxed frame below.</Hint>
			</Field>
			<div>
				<button
					class="button"
					type="button"
					onclick={() => (applied = draft)}
				>
					Apply
				</button>
			</div>
		</div>

		{#if machine && resourceName}
			<div class="border-medium overflow-hidden rounded-sm border">
				<ViamProvider {dialConfigs}>
					<CustomControl
						{partID}
						{resourceName}
						{html}
					/>
				</ViamProvider>
			</div>
		{:else}
			<p class="text-subtle-1 text-sm">
				Add the machine to the machine list, then open this page with
				<code class="font-roboto-mono">?partID=…&amp;resourceName=…</code>
			</p>
		{/if}
	</div>
</main>
