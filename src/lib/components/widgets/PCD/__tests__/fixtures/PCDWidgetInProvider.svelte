<script lang="ts">
	import type { ComponentProps } from 'svelte'

	import WidgetsProvider from '#lib/WidgetsProvider.svelte'

	import PCDWidget from '../../PCDWidget.svelte'

	type Props = ComponentProps<typeof PCDWidget>

	const props: Props = $props()
</script>

<WidgetsProvider>
	<PCDWidget {...props} />
</WidgetsProvider>
