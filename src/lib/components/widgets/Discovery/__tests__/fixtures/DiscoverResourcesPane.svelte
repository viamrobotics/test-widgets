<script lang="ts">
	import '../../../../../../app.css'

	import type { Component } from 'svelte'

	interface Props {
		widget: Component<{ partID: string; resourceName: string }>
		partID?: string
		resourceName?: string
	}

	const { widget: Widget, partID = 'test-part', resourceName = 'test-discovery' }: Props = $props()
</script>

<div
	class="w-80"
	data-testid="pane"
>
	<Widget
		{partID}
		{resourceName}
	/>
</div>
