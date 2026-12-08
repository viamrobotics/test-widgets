<script lang="ts">
	import '../../../../../../app.css'

	import type { appRobotApi } from '@viamrobotics/sdk'

	import type { ComponentPreview } from '../../component-preview'

	import DiscoveryControls from '../../DiscoveryControls.svelte'

	interface Props {
		withPreview?: boolean
		/** 672 px, the `@2xl` container width, instead of 320 px. */
		isWide?: boolean
		partID?: string
		resourceName?: string
		onaddcomponent?: (component: appRobotApi.ComponentConfig) => void
	}

	const {
		onaddcomponent,
		withPreview = false,
		isWide = false,
		partID = 'test-part',
		resourceName = 'test-discovery',
	}: Props = $props()

	function previewText(current: ComponentPreview) {
		if (current.loading) return 'loading'
		return current.preview ?? 'none'
	}
</script>

{#snippet preview(current: ComponentPreview)}
	<p>{current.component.name}: {previewText(current)}</p>
{/snippet}

<div
	class={isWide ? 'w-168' : 'w-80'}
	data-testid="pane"
>
	<DiscoveryControls
		{partID}
		{resourceName}
		componentPreview={withPreview ? preview : undefined}
		{onaddcomponent}
	/>
</div>
