<!--
@component
Mounts one `$recipes` component against a fresh in-memory demo machine, inside svelte-sdk's
`ViamProvider`. Use it as a `client:only="svelte"` island, so nothing runs during SSR. The machine's
timers stop when the island unmounts.
-->
<script lang="ts">
	import { ViamProvider } from '@viamrobotics/svelte-sdk'

	import { DEMO_PART_ID, recipeApi } from './demo-identity'
	import { createDemoMachine } from './demo-machine'
	import { provideDemoMachine } from './demo-machine-context'
	import { servedResourceName } from './demo-resources'
	import { loadRecipe } from './load-recipe'

	interface Props {
		/** The recipe as `<resource>/<file>` under `$recipes`, such as `motor/test-card`. */
		recipe: string
	}

	const { recipe }: Props = $props()

	const machine = createDemoMachine()
	provideDemoMachine(machine)

	$effect(() => () => machine.dispose())

	const resourceName = $derived(servedResourceName(recipeApi(recipe)))
	const Recipe = $derived(loadRecipe(recipe))
</script>

<ViamProvider dialConfigs={{}}>
	{#await Recipe then LoadedRecipe}
		<LoadedRecipe
			partID={DEMO_PART_ID}
			{resourceName}
		/>
	{:catch error}
		<p
			class="text-danger-dark text-sm"
			role="alert"
		>
			{String(error)}
		</p>
	{/await}
</ViamProvider>
