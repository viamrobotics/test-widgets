<!--
@component
A Preview button that opens one segmented object in a dialog: its point cloud with its geometries
over it, in a scene the person can orbit and measure in. The scene exists only while the dialog is
open, so a long list of objects holds no more than one.
-->
<script lang="ts">
	import type { PointCloudObject } from '@viamrobotics/sdk'

	import { Dialog } from '@viamrobotics/prime-ui'

	import ObjectScene from './ObjectScene.svelte'

	interface Props {
		object: PointCloudObject
		/** Names the object in the button and the dialog, such as `Object 1`. */
		name: string
	}

	const { object, name }: Props = $props()

	let isOpen = $state(false)

	// One array per object, so the scene's parse error stays tied to the object it was raised for.
	const objects = $derived([object])
</script>

<Dialog bind:open={isOpen}>
	<Dialog.Trigger
		class="button button-compact"
		aria-label="Preview {name}"
	>
		Preview
	</Dialog.Trigger>
	<Dialog.Content class="flex w-[calc(100%-2rem)] max-w-2xl flex-col gap-3 overflow-y-auto">
		<Dialog.Title class="text-heading">{name}</Dialog.Title>
		<Dialog.Description class="text-subtle-1 text-xs">
			The object's point cloud, with its geometries drawn over it.
		</Dialog.Description>

		<div class="bg-light relative aspect-square w-full overflow-hidden">
			{#if isOpen}
				<ObjectScene {objects} />
			{/if}
		</div>

		<div class="flex justify-end">
			<Dialog.Close class="button">Close</Dialog.Close>
		</div>
	</Dialog.Content>
</Dialog>
